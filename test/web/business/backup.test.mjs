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
  const { data, attempts, drills } = mergeBackup(current, incoming);
  assert.deepEqual(data['lms:b:history'].map((h) => [h.startedAt, h.correct]), [[30, 28], [20, 28], [10, 30]]);
  assert.deepEqual(data['lms:b:drill'], [drill(2, 3), drill(1, 5)]);
  assert.deepEqual(data['lms:pins'], ['b', 'a1']);
  assert.deepEqual(data['lms:b:sim'], { seen: [1, 2, 3], rehearsal: { at: 9, score: 80 }, checks: { a: true, b: true } });
  assert.deepEqual(data['lms:b:study'], { 1: 12, 2: 7 });
  assert.equal(data['lms:theme'], 'dark');
  assert.deepEqual(data['lms:a1:history'], [attempt(1)]);
  assert.equal(data['lms:a1:gearbox'], 'automatic');
  assert.deepEqual([attempts, drills], [2, 1]);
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

test('the summary counts attempts, drills and the classes that have either', () => {
  assert.deepEqual(backupSummary({ 'lms:b:history': [attempt(1), attempt(2)], 'lms:b:drill': [drill(1, 1)], 'lms:a1:drill': [drill(1, 1)], 'lms:c:history': [], 'lms:pins': ['c'] }), { attempts: 2, drills: 2, classes: 2 });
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
  }));
  assert.deepEqual(data, {
    'lms:b:history': [GOOD],
    'lms:b:drill': [{ id: 1, chosen: 2, at: 3 }],
    'lms:pins': ['b'],
    'lms:b:study': { 1: 12 },
    'lms:b:sim': { seen: [1], rehearsal: null, checks: { a: true } },
    'lms:b:gearbox': 'automatic',
  });
  assert.deepEqual(readBackup(file({ 'lms:b:sim': { rehearsal: { at: 1, score: 90, pass: true } } }))['lms:b:sim'].rehearsal, { at: 1, score: 90, pass: true }, 'a good rehearsal is kept');
  assert.deepEqual(readBackup(file({ 'lms:b:history': 'x', 'lms:b:sim': [], 'lms:b:study': 'x' })), { 'lms:b:history': [], 'lms:b:sim': { seen: [], rehearsal: null, checks: {} }, 'lms:b:study': {} });
});
