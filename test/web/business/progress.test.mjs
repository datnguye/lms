import assert from 'node:assert/strict';
import { test } from 'node:test';
import { timeTaken } from '../../../src/web/business/exam.js';
import { createProgress, isValidAttempt, localDate } from '../../../src/web/business/progress.js';
import { createStorage } from '../../../src/web/data/storage.js';
import { memoryStorage, seeded } from '../../helpers.mjs';

const NOW = new Date(2026, 11, 1, 9, 0).getTime();
const CURRENT = { id: 'old', effective: '2025-06-01', questions: 3, minutes: 1, passMark: 2, criticalFails: true, draw: [{ from: 'critical', count: 1 }, { chapter: 1, count: 2 }] };
const NEXT = { id: 'new', effective: '2027-03-01', questions: 2, minutes: 2, passMark: 2, criticalFails: false, draw: [{ chapter: 1, count: 2 }] };
const QUESTIONS = [
  { id: 1, chapter: 1, options: ['a', 'b'], answer: 1, critical: true },
  { id: 2, chapter: 1, options: ['a', 'b', 'c'], answer: 2, critical: false },
  { id: 3, chapter: 1, options: ['a', 'b'], answer: 1, critical: false },
];
const MODULE = { id: 'm', rules: [CURRENT, NEXT], chapters: [{ id: 1, name: 'Một', short: '1' }], questions: QUESTIONS };

function setup(entries) {
  const clock = { t: NOW };
  const backend = memoryStorage(entries);
  const progress = createProgress({ storage: createStorage(backend), now: () => clock.t, random: seeded(3) });
  return { clock, backend, progress };
}
const stored = (backend, name) => JSON.parse(backend.getItem(`lms:m:${name}`));

test('localDate pads the local calendar date', () => assert.equal(localDate(new Date(2027, 2, 1, 0, 5).getTime()), '2027-03-01'));

for (const [name, exam, valid] of [
  ['a good attempt', { rule: 'old', ids: [1, 2], criticalIds: [1], answers: {} }, true],
  ['nothing', null, false],
  ['an unknown rule set', { rule: 'gone', ids: [1], criticalIds: [], answers: {} }, false],
  ['a question outside the bank', { rule: 'old', ids: [9], criticalIds: [], answers: {} }, false],
  ['ids that are not a list', { rule: 'old', ids: 5, criticalIds: [], answers: {} }, false],
  ['no critical list', { rule: 'old', ids: [1], answers: {} }, false],
  ['no answers', { rule: 'old', ids: [1], criticalIds: [] }, false],
  ['answers that are not an object', { rule: 'old', ids: [1], criticalIds: [], answers: 3 }, false],
]) {
  test(`isValidAttempt: ${name}`, () => assert.equal(isValidAttempt(MODULE, exam), valid));
}

test('a fresh learner has no exam, no history, today, and the rule set in force', () => {
  const { progress } = setup({ 'lms:m:exam': '{"rule":"old"}', 'lms:m:history': '"x"' });
  assert.equal(progress.exam(MODULE), null);
  assert.equal(progress.running(MODULE), null);
  assert.deepEqual(progress.history(MODULE), []);
  assert.equal(progress.today(), '2026-12-01');
  assert.equal(progress.guard(MODULE), 'none');
  assert.equal(progress.selectedRule(MODULE).id, 'old');
  assert.deepEqual(progress.choices(MODULE).map((r) => r.id), ['old', 'new']);
});

test('pick chooses an upcoming rule set, falling back when it is not selectable', () => {
  const { progress } = setup();
  progress.pick(MODULE, 'new');
  assert.equal(progress.selectedRule(MODULE).id, 'new');
  progress.pick(MODULE, 'gone');
  assert.equal(progress.selectedRule(MODULE).id, 'old');
});

test('start draws from the selected rule set and keeps the exam running', () => {
  const { progress, backend } = setup();
  const exam = progress.start(MODULE);
  assert.equal(exam.rule, 'old');
  assert.equal(exam.ids.length, 3);
  assert.equal(exam.startedAt, NOW);
  assert.deepEqual(stored(backend, 'exam'), exam);
  assert.equal(progress.guard(MODULE), 'running');
  assert.equal(progress.secondsLeft(MODULE, exam), 60);
});

test('answer, move and flag change only a running exam, inside its bounds', () => {
  const { progress } = setup();
  progress.start(MODULE);
  const first = progress.running(MODULE).ids[0];
  assert.equal(progress.answer(MODULE, 0), null);
  assert.equal(progress.answer(MODULE, 9), null);
  assert.equal(progress.answer(MODULE, 1).answers[first], 1);
  assert.equal(progress.moveTo(MODULE, -1), null);
  assert.equal(progress.moveTo(MODULE, 3), null);
  assert.equal(progress.moveTo(MODULE, 2).current, 2);
  const flagged = progress.running(MODULE).ids[2];
  assert.deepEqual(progress.toggleFlag(MODULE).flagged, [flagged]);
  assert.deepEqual(progress.toggleFlag(MODULE).flagged, []);
});

test('submit records a history entry once and freezes the exam', () => {
  const { progress, backend } = setup();
  const exam = progress.start(MODULE);
  exam.ids.forEach((id) => { progress.moveTo(MODULE, exam.ids.indexOf(id)); progress.answer(MODULE, QUESTIONS[id - 1].answer); });
  assert.equal(progress.submit(MODULE).submitted, true);
  assert.equal(progress.submit(MODULE), null);
  assert.equal(progress.answer(MODULE, 1), null);
  assert.equal(progress.toggleFlag(MODULE), null);
  assert.equal(progress.moveTo(MODULE, 0), null);
  const [entry] = stored(backend, 'history');
  assert.deepEqual({ ...entry, exam: undefined }, { at: NOW, startedAt: NOW, rule: 'old', correct: 3, total: 3, passed: true, failReason: null, passMark: 2, exam: undefined });
  assert.equal(entry.exam.timedOut, false);
  assert.deepEqual(progress.attempt(MODULE, String(NOW)), { ...entry.exam, at: NOW });
  assert.equal(progress.attempt(MODULE, '1'), null);
});

test('an exam past its time is submitted as timed out by guard, start and submitExpired', () => {
  for (const act of [(p) => p.guard(MODULE), (p) => p.start(MODULE), (p) => p.submitExpired([MODULE])]) {
    const { progress, clock } = setup();
    progress.start(MODULE);
    clock.t += 61_000;
    const out = act(progress);
    const [entry] = progress.history(MODULE);
    assert.equal(entry.exam.timedOut, true);
    assert.equal(entry.failReason, 'critical');
    assert.equal(timeTaken(CURRENT, entry.startedAt, entry.at), 60);
    if (Array.isArray(out)) assert.equal(out[0].module, MODULE);
  }
});

test('submitExpired leaves running and finished exams alone', () => {
  const { progress } = setup();
  assert.deepEqual(progress.submitExpired([MODULE]), []);
  progress.start(MODULE);
  assert.deepEqual(progress.submitExpired([MODULE]), []);
  assert.equal(progress.history(MODULE).length, 0);
});

test('starting again while time is left discards the old exam without a history row', () => {
  const { progress, clock } = setup();
  progress.start(MODULE);
  clock.t += 5_000;
  assert.equal(progress.start(MODULE).startedAt, NOW + 5_000);
  assert.equal(progress.history(MODULE).length, 0);
});

test('a module with a pool keeps the bank numbers: exams, answers, drills and the weak report find questions by id', () => {
  const { progress } = setup();
  const pooled = { ...MODULE, questions: QUESTIONS.map((q) => ({ ...q, id: q.id * 10 })) };
  const exam = progress.start(pooled);
  assert.deepEqual([...exam.ids].sort(), [10, 20, 30]);
  assert.ok(isValidAttempt(pooled, progress.running(pooled)));
  progress.answer(pooled, 2);
  assert.equal(Object.keys(progress.running(pooled).answers).length, 1);
  assert.deepEqual(progress.practise(pooled, 20, 1), { right: false });
  assert.equal(progress.practise(pooled, 2, 1), null);
  assert.deepEqual(progress.weak(pooled).questions.map((row) => row.question.id), [20]);
});

test('practise records drill answers in the bank only, and weak reads exams and drills together', () => {
  const { progress, backend, clock } = setup({ 'lms:m:drill': '"x"', 'lms:m:history': JSON.stringify([{ at: 1, exam: { rule: 'gone', ids: [1], criticalIds: [], answers: {} } }]) });
  assert.deepEqual(progress.weak(MODULE).questions, []);
  progress.start(MODULE);
  progress.submit(MODULE);
  assert.deepEqual(progress.weak(MODULE).questions.map((row) => row.question.id).sort(), [1, 2, 3]);
  assert.equal(progress.practise(MODULE, 9, 1), null);
  assert.equal(progress.practise(MODULE, 2, 0), null);
  assert.equal(progress.practise(MODULE, 2, 4), null);
  clock.t += 1;
  assert.deepEqual(progress.practise(MODULE, 2, 1), { right: false });
  clock.t += 1;
  assert.deepEqual(progress.practise(MODULE, 2, 2), { right: true });
  assert.deepEqual(stored(backend, 'drill'), [{ id: 2, chosen: 1, at: NOW + 1 }, { id: 2, chosen: 2, at: NOW + 2 }]);
  assert.equal(progress.weak(MODULE).questions.find((row) => row.question.id === 2).seen, 3);
});

test('start draws by need: from drills, and from an exam that has just run out', () => {
  const module = { ...MODULE, rules: [{ ...CURRENT, draw: [{ chapter: 1, count: 1 }] }], questions: [...QUESTIONS, ...Array.from({ length: 20 }, (_, i) => ({ ...QUESTIONS[2], id: i + 4 }))] };
  const { progress, clock } = setup();
  progress.practise(module, 3, 2);
  assert.deepEqual(progress.start(module).ids, [3]);
  progress.practise(module, 3, 1);
  progress.practise(module, 3, 1);
  const { ids } = progress.start(module);
  assert.notDeepEqual(ids, [3]);
  clock.t += 61_000;
  assert.deepEqual(progress.start(module).ids, ids);
});

test('clearHistory, which also drops drills, and theme', () => {
  const { progress, backend } = setup();
  progress.start(MODULE);
  progress.submit(MODULE);
  progress.practise(MODULE, 1, 1);
  progress.clearHistory(MODULE);
  assert.deepEqual(progress.history(MODULE), []);
  assert.equal(backend.getItem('lms:m:drill'), null);
  assert.equal(progress.theme(), null);
  assert.equal(progress.theme('light'), 'light');
  assert.equal(progress.theme(), 'light');
});

test('the gearbox is manual until chosen, remembered per module, and a stored oddity reads as manual', () => {
  const { progress, backend } = setup();
  assert.equal(progress.gearbox(MODULE), 'manual');
  assert.equal(progress.gearbox(MODULE, 'automatic'), 'automatic');
  assert.equal(stored(backend, 'gearbox'), 'automatic');
  assert.equal(progress.gearbox(MODULE), 'automatic');
  backend.setItem('lms:m:gearbox', '"cvt"');
  assert.equal(progress.gearbox(MODULE), 'manual');
});

const DAILY = { date: '2026-12-05', score: 900, right: 9, answered: 10, streak: 2, longest: 4 };
const GAME = {
  best: 5, right: 12, muted: false, untimed: true, maps: { 'lang-que': { best: 300, cleared: true } }, daily: DAILY,
  signs: { best: { 1: { score: 540, seconds: 50, moves: 7 } } }, ride: { best: 85 }, unlocks: { bike: 'xe-ga', seen: ['xe-ga'] },
};

test('saving one game sub-key keeps every other mode\'s sub-key', () => {
  const { progress, backend } = setup({ 'lms:m:game': JSON.stringify(GAME) });
  assert.deepEqual(progress.game(MODULE), GAME);
  progress.game(MODULE, { muted: true });
  assert.deepEqual(stored(backend, 'game'), { ...GAME, muted: true });
});

test('a broken game sub-key reads as its default, the others stay', () => {
  const { progress } = setup({ 'lms:m:game': JSON.stringify({
    ...GAME, right: 'x', maps: { nowhere: { best: 1, cleared: true }, 'nga-tu': { best: 'x' } }, daily: { ...DAILY, right: 99 },
    signs: { best: { 1: { score: -1 }, 7: { score: 1, seconds: 1, moves: 1 } } }, ride: { best: 120 }, unlocks: { bike: 'xe-ga', outfit: 7, seen: ['xe-ga', 'xe-ga', 'nope', 3] },
  }) });
  const { daily, signs, ride, ...rest } = GAME;
  assert.deepEqual(progress.game(MODULE), { ...rest, right: 0, maps: {}, unlocks: { bike: 'xe-ga', seen: ['xe-ga'] } });
  const half = setup({ 'lms:m:game': JSON.stringify({ unlocks: {}, signs: { best: { 2: { score: 700, seconds: 61, moves: 9 } } } }) });
  assert.deepEqual(half.progress.game(MODULE), { best: 0, right: 0, muted: false, untimed: false, maps: {}, signs: { best: { 2: { score: 700, seconds: 61, moves: 9 } } }, unlocks: { seen: [] } });
});

test('the game keeps its best score and choices per module, merges a patch, and reads oddities as the defaults', () => {
  const { progress, backend } = setup();
  const DEFAULTS = { best: 0, right: 0, muted: false, untimed: false, maps: {} };
  assert.deepEqual(progress.game(MODULE), DEFAULTS);
  assert.deepEqual(progress.game(MODULE, { best: 900 }), { ...DEFAULTS, best: 900 });
  assert.deepEqual(progress.game(MODULE, { muted: true }), { ...DEFAULTS, best: 900, muted: true });
  assert.deepEqual(stored(backend, 'game'), { ...DEFAULTS, best: 900, muted: true });
  progress.clearHistory(MODULE);
  assert.equal(progress.game(MODULE).best, 900, 'Xóa lịch sử keeps the best score');
  for (const odd of ['[1]', '"x"', '{"best":-5,"muted":"yes","untimed":1}', '{"best":"9"}']) {
    backend.setItem('lms:m:game', odd);
    assert.deepEqual(progress.game(MODULE), DEFAULTS, odd);
  }
});

test('Đang học lists the modules with an attempt or a drill kept, nothing else', () => {
  const { progress } = setup();
  const other = { ...MODULE, id: 'other' };
  assert.deepEqual(progress.learning([MODULE, other]), []);
  progress.practise(MODULE, 1, 1);
  assert.deepEqual(progress.learning([MODULE, other]), ['m']);
  progress.start(other);
  progress.submit(other);
  assert.deepEqual(progress.learning([MODULE, other]), ['m', 'other']);
});

test('the study position is remembered per page, the first question is not kept, and nothing reads as the start', () => {
  const { progress, backend } = setup();
  assert.equal(progress.studyAt(MODULE, '1'), null);
  assert.equal(progress.studyAt(MODULE, '1', 2), 2);
  progress.studyAt(MODULE, '1/g', 3);
  assert.deepEqual(stored(backend, 'study'), { 1: 2, '1/g': 3 });
  progress.studyAt(MODULE, '1', null);
  assert.equal(progress.studyAt(MODULE, '1'), null);
  backend.setItem('lms:m:study', '[1]');
  assert.equal(progress.studyAt(MODULE, '1/g'), null);
});

const SIM_MODULE = { ...MODULE, simulator: {}, course: { exercises: [{ no: 1 }, { no: 2 }] }, day: {} };

test('the last rehearsal counts only under the rule set it was taken under, on the sa hình page and in Nên làm tiếp', () => {
  const { progress, clock } = setup();
  clock.t = new Date(2026, 11, 5, 9).getTime();
  progress.rehearsed(MODULE, 90, true);
  assert.equal(progress.sim(MODULE).rehearsal.rule, 'old');
  progress.pick(MODULE, 'new');
  assert.equal(progress.sim(MODULE).rehearsal, null);
  progress.pick(MODULE, 'old');
  assert.equal(progress.sim(MODULE).rehearsal.score, 90);
});

test('sa hình progress keeps the exercises seen once each, the last full rehearsal and the ticked exam-day items', () => {
  const { progress, backend } = setup();
  assert.deepEqual(progress.sim(MODULE), { seen: [], rehearsal: null, checks: {} });
  progress.see(MODULE, 3);
  progress.see(MODULE, 3);
  progress.see(MODULE, 1);
  progress.rehearsed(MODULE, 85, true);
  progress.check(MODULE, 'bring-0', true);
  progress.check(MODULE, 'car-1', false);
  assert.deepEqual(stored(backend, 'sim'), { seen: [3, 1], rehearsal: { at: NOW, score: 85, pass: true, rule: 'old' }, checks: { 'bring-0': true, 'car-1': false } });
  backend.setItem('lms:m:sim', '[1]');
  assert.deepEqual(progress.sim(MODULE), { seen: [], rehearsal: null, checks: {} });
  for (const rehearsal of [5, { score: '<b>', pass: true }, { score: 90, pass: 'yes' }]) {
    backend.setItem('lms:m:sim', JSON.stringify({ seen: [1, 'x', 1, 0, 12], rehearsal, checks: [] }));
    assert.deepEqual(progress.sim(MODULE), { seen: [1], rehearsal: null, checks: {} });
  }
});

const passed = (n, of) => Array.from({ length: of }, (_, i) => ({ at: i, startedAt: i, rule: 'old', correct: 3, total: 3, passed: i < n, exam: null }));

for (const [name, module, history, sim, running, kind] of [
  ['an exam running', SIM_MODULE, [], null, true, { kind: 'resume' }],
  ['no exam yet', SIM_MODULE, [], null, false, { kind: 'stage', no: 1 }],
  ['steady theory, nothing seen', SIM_MODULE, passed(4, 5), null, false, { kind: 'learn', no: 1, left: 2 }],
  ['one exercise seen', SIM_MODULE, passed(5, 5), { seen: [1] }, false, { kind: 'learn', no: 2, left: 1 }],
  ['every exercise seen', SIM_MODULE, passed(5, 5), { seen: [2, 1] }, false, { kind: 'rehearse' }],
  ['a failed rehearsal', SIM_MODULE, passed(5, 5), { seen: [1, 2], rehearsal: { score: 70, pass: false } }, false, { kind: 'rehearse' }],
  ['a passed rehearsal', SIM_MODULE, passed(5, 5), { seen: [1, 2], rehearsal: { score: 90, pass: true } }, false, { kind: 'day' }],
  ['no sa hình and no exam day', MODULE, passed(5, 5), null, false, { kind: 'exam' }],
]) {
  test(`Nên làm tiếp: ${name}`, () => {
    const { progress } = setup({ 'lms:m:history': JSON.stringify(history), ...(sim ? { 'lms:m:sim': JSON.stringify(sim) } : {}) });
    if (running) progress.start(module);
    assert.deepEqual(progress.nextStep(module), kind);
  });
}

test('Nên làm tiếp: the opening stages until every question is learned, then the first mock exam', () => {
  const { progress } = setup();
  progress.practise(MODULE, 1, 1);
  assert.deepEqual(progress.nextStep(MODULE), { kind: 'stage', no: 2 });
  progress.practise(MODULE, 2, 1);
  assert.deepEqual(progress.stages(MODULE).map((stage) => stage.left), [[], [3, 2]]);
  assert.deepEqual(progress.stages(MODULE, progress.weak(MODULE)), progress.stages(MODULE));
  progress.practise(MODULE, 2, 2);
  progress.practise(MODULE, 3, 1);
  assert.deepEqual(progress.nextStep(MODULE), { kind: 'theory' });
});

test('a licence class is pinned and unpinned, and a stored oddity reads as no pins', () => {
  const { progress, backend } = setup({ 'lms:pins': '"b"' });
  assert.deepEqual(progress.pins(), []);
  progress.togglePin('b');
  progress.togglePin('c');
  progress.togglePin('b');
  assert.deepEqual(JSON.parse(backend.getItem('lms:pins')), ['c']);
});

test('Nên làm tiếp: weak questions while under 4 of the last 5 attempts passed', () => {
  const { progress } = setup();
  progress.start(MODULE);
  progress.submit(MODULE);
  assert.deepEqual(progress.nextStep(SIM_MODULE), { kind: 'weak', passes: 0, total: 1, misses: 3 });
});
