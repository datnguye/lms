import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BACKUP_KIND, backupSummary, makeBackup, mergeBackup, readBackup } from '../../../src/web/business/backup.js';

const AT = 1_780_000_000_000;
const attempt = (startedAt, correct = 28) => ({ startedAt, at: startedAt + 600_000, correct });
const drill = (id, at) => ({ id, chosen: 1, at });

test('a backup keeps every lms: key but the ad choice and the exam in progress', () => {
  const entries = { 'lms:b:history': [attempt(1)], 'lms:b:exam': { ids: [] }, 'lms:consent': { choice: 'none' }, 'lms:pins': ['b'], other: 1 };
  assert.deepEqual(makeBackup(entries, AT), { kind: BACKUP_KIND, version: 1, at: AT, data: { 'lms:b:history': [attempt(1)], 'lms:pins': ['b'] } });
});

for (const [name, text] of [
  ['broken JSON', '{'],
  ['another kind', JSON.stringify({ kind: 'x', version: 1, data: {} })],
  ['another version', JSON.stringify({ kind: BACKUP_KIND, version: 2, data: {} })],
  ['data that is not a table', JSON.stringify({ kind: BACKUP_KIND, version: 1, data: [] })],
  ['a key outside lms:', JSON.stringify({ kind: BACKUP_KIND, version: 1, data: { theme: 'x' } })],
  ['the exam in progress', JSON.stringify({ kind: BACKUP_KIND, version: 1, data: { 'lms:b:exam': {} } })],
  ['a progress key the page does not know', JSON.stringify({ kind: BACKUP_KIND, version: 1, data: { 'lms:zzz': 'x' } })],
  ['not an object', 'null'],
]) {
  test(`readBackup refuses ${name}`, () => assert.equal(readBackup(text), null));
}

test('readBackup rethrows what is not a JSON error', () => {
  assert.throws(() => readBackup({ toString() { throw new TypeError('unreadable'); } }), TypeError);
});

test('readBackup gives the data of a good file', () => {
  assert.deepEqual(readBackup(JSON.stringify(makeBackup({ 'lms:pins': ['a'] }, AT))), { 'lms:pins': ['a'] });
});

test('merging keeps what is here, adds what is missing and counts the new attempts and drills', () => {
  const current = {
    'lms:b:history': [attempt(20), attempt(10, 30)],
    'lms:b:drill': [drill(1, 5)],
    'lms:pins': ['b'],
    'lms:b:sim': { seen: [1, 2], rehearsal: { at: 9, score: 80 }, checks: { a: true } },
    'lms:b:study': { 1: 12 },
    'lms:theme': 'dark',
  };
  const incoming = {
    'lms:b:history': [attempt(30), attempt(10, 1)],
    'lms:b:drill': [drill(1, 5), drill(2, 3)],
    'lms:pins': ['a1', 'b'],
    'lms:b:sim': { seen: [3], rehearsal: { at: 7, score: 60 }, checks: { a: false, b: true } },
    'lms:b:study': { 1: 40, 2: 7 },
    'lms:theme': 'light',
    'lms:a1:history': [attempt(1)],
    'lms:a1:gearbox': 'automatic',
  };
  const { data, attempts, drills, games } = mergeBackup(current, incoming);
  assert.deepEqual(data['lms:b:history'].map((h) => [h.startedAt, h.correct]), [[30, 28], [20, 28], [10, 30]]);
  assert.deepEqual(data['lms:b:drill'], [drill(2, 3), drill(1, 5)]);
  assert.deepEqual(data['lms:pins'], ['b', 'a1']);
  assert.deepEqual(data['lms:b:sim'], { seen: [1, 2, 3], rehearsal: { at: 9, score: 80 }, checks: { a: true, b: true } });
  assert.deepEqual(data['lms:b:study'], { 1: 12, 2: 7 });
  assert.equal(data['lms:theme'], 'dark');
  assert.deepEqual(data['lms:a1:history'], [attempt(1)]);
  assert.equal(data['lms:a1:gearbox'], 'automatic');
  assert.deepEqual([attempts, drills, games], [2, 1, 0]);
  assert.deepEqual(mergeBackup({ ...current, ...data }, incoming).attempts + mergeBackup({ ...current, ...data }, incoming).drills, 0, 'the same file twice adds nothing');
});

test('a newer rehearsal from the file wins, and odd stored shapes read as empty', () => {
  const { data } = mergeBackup({ 'lms:b:sim': { seen: 'x', rehearsal: { at: 1 } }, 'lms:b:history': 'x', 'lms:b:study': [] }, { 'lms:b:sim': { rehearsal: { at: 5 } }, 'lms:b:history': [attempt(1)], 'lms:b:study': { 1: 2 } });
  assert.deepEqual(data['lms:b:sim'], { seen: [], rehearsal: { at: 5 }, checks: {} });
  assert.deepEqual(data['lms:b:history'], [attempt(1)]);
  assert.deepEqual(data['lms:b:study'], { 1: 2 });
  assert.deepEqual(mergeBackup({}, { 'lms:c:sim': { seen: [1] } }).data['lms:c:sim'], { seen: [1], rehearsal: null, checks: {} }, 'no rehearsal on either side');
  assert.deepEqual(mergeBackup({ 'lms:c:sim': { rehearsal: { at: 2 } } }, { 'lms:c:sim': {} }).data['lms:c:sim'].rehearsal, { at: 2 }, 'only this browser rehearsed');
});

test('the summary counts attempts, drills, the classes with game data and the classes that have any of them', () => {
  assert.deepEqual(backupSummary({ 'lms:b:history': [attempt(1), attempt(2)], 'lms:b:drill': [drill(1, 1)], 'lms:a1:drill': [drill(1, 1)], 'lms:c:history': [], 'lms:pins': ['c'] }), { attempts: 2, drills: 2, games: 0, classes: 2 });
  assert.deepEqual(backupSummary({ 'lms:a1:game': { best: 5 }, 'lms:b:game': {}, 'lms:b:drill': [drill(1, 1)] }), { attempts: 0, drills: 1, games: 2, classes: 2 }, 'game data alone is something to back up');
});

const GOOD = { rule: 'r', startedAt: 1, at: 2, correct: 28, total: 30, passed: true };
const file = (data) => JSON.stringify({ kind: BACKUP_KIND, version: 1, data });

test('a file keeps only items in the shape the page writes: hostile or odd ones are dropped', () => {
  const data = readBackup(file({
    'lms:b:history': [GOOD, null, 'x', { ...GOOD, startedAt: 3, correct: '<img src=x onerror=alert(1)>' }, { ...GOOD, startedAt: 4, total: 0 }, { ...GOOD, startedAt: 5, passed: 'yes' }],
    'lms:b:drill': [{ id: 1, chosen: 2, at: 3 }, { id: '1', chosen: 2, at: 3 }, null],
    'lms:pins': ['b', 1, null],
    'lms:b:study': { 1: 12, 2: '#x)', 3: null },
    'lms:b:sim': { seen: [1, 'x', 2.5], rehearsal: { at: 1, score: '9', pass: true }, checks: { a: true, b: 'y' } },
    'lms:theme': { evil: true },
    'lms:b:gearbox': 'automatic',
    'lms:b:game': { best: '9999', muted: 'yes', untimed: true, extra: 1, maps: { 'nga-tu': { best: '<b>', cleared: true } } },
  }));
  assert.deepEqual(data, {
    'lms:b:history': [GOOD],
    'lms:b:drill': [{ id: 1, chosen: 2, at: 3 }],
    'lms:pins': ['b'],
    'lms:b:study': { 1: 12 },
    'lms:b:sim': { seen: [1], rehearsal: null, checks: { a: true } },
    'lms:b:gearbox': 'automatic',
    'lms:b:game': { best: 0, right: 0, muted: false, untimed: true, maps: {} },
  });
  assert.deepEqual(readBackup(file({ 'lms:b:sim': { rehearsal: { at: 1, score: 90, pass: true } } }))['lms:b:sim'].rehearsal, { at: 1, score: 90, pass: true }, 'a good rehearsal is kept');
  assert.deepEqual(readBackup(file({ 'lms:b:history': 'x', 'lms:b:sim': [], 'lms:b:study': 'x' })), { 'lms:b:history': [], 'lms:b:sim': { seen: [], rehearsal: null, checks: {} }, 'lms:b:study': {} });
});

const DAY = (date, streak, longest) => ({ date, score: 900, right: 9, answered: 10, streak, longest });
const HERE = {
  best: 300, right: 40, muted: true, untimed: false, maps: { 'nga-tu': { best: 500, cleared: false }, 'lang-que': { best: 100, cleared: true } },
  daily: DAY('2026-12-04', 3, 3), signs: { best: { 1: { score: 500, seconds: 40, moves: 8 }, 2: { score: 700, seconds: 60, moves: 9 } } },
  ride: { best: 70 }, unlocks: { bike: 'xe-ga', seen: ['xe-ga'] },
};
const THERE = {
  best: 900, right: 20, muted: false, untimed: true, maps: { 'nga-tu': { best: 200, cleared: true }, 'deo-nui': { best: 50, cleared: false } },
  daily: DAY('2026-12-05', 1, 5), signs: { best: { 1: { score: 500, seconds: 30, moves: 8 }, 3: { score: 900, seconds: 90, moves: 12 } } },
  ride: { best: 90 }, unlocks: { bike: 'mo-to', outfit: 'mu-vang', seen: ['mu-vang'] },
};

test('Trò chơi merges part by part: the higher Kỷ lục and total, cleared maps gathered, the later day, this browser\'s choices', () => {
  const { data, games } = mergeBackup({ 'lms:b:game': HERE }, { 'lms:b:game': THERE, 'lms:a1:game': THERE });
  assert.equal(games, 2, 'the classes whose game data the file carried');
  assert.deepEqual(data['lms:b:game'], {
    best: 900, right: 40, muted: true, untimed: false,
    maps: { 'nga-tu': { best: 500, cleared: true }, 'lang-que': { best: 100, cleared: true }, 'deo-nui': { best: 50, cleared: false } },
    daily: DAY('2026-12-05', 1, 5),
    signs: { best: { 1: { score: 500, seconds: 30, moves: 8 }, 2: { score: 700, seconds: 60, moves: 9 }, 3: { score: 900, seconds: 90, moves: 12 } } },
    ride: { best: 90 }, unlocks: { bike: 'xe-ga', outfit: 'mu-vang', seen: ['xe-ga', 'mu-vang'] },
  });
  assert.deepEqual(data['lms:a1:game'], THERE, 'nothing here yet: the file\'s game as it is');
  assert.deepEqual(mergeBackup({ 'lms:b:game': THERE }, { 'lms:b:game': HERE }).data['lms:b:game'].signs.best[1], THERE.signs.best[1], 'either way the faster tie wins');
});

test('Trò chơi keeps the file\'s Gara choice for a kind chosen nowhere here', () => {
  const { data } = mergeBackup({ 'lms:b:game': { best: 5 } }, { 'lms:b:game': { unlocks: { bike: 'mo-to', seen: ['mo-to'] } } });
  assert.deepEqual(data['lms:b:game'].unlocks, { bike: 'mo-to', seen: ['mo-to'] });
});

test('Trò chơi with a mode on neither side merges without inventing it', () => {
  const { data } = mergeBackup({ 'lms:b:game': { best: 5 } }, { 'lms:b:game': { best: 'x', unlocks: { seen: ['xe-ga'] } } });
  assert.deepEqual(data['lms:b:game'], { best: 5, right: 0, muted: false, untimed: false, maps: {}, unlocks: { seen: ['xe-ga'] } });
});
