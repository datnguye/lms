import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIVES, MAX_LEVEL, choose, cruiseSeconds, go, levelOf, multiplier, readSeconds, scrollFactor, startRun, steer, stopRun, tick } from '../../../src/web/business/game.js';
import { seeded } from '../../helpers.mjs';

const RESULT = 1.5;
const WRONG = 3.5;
const NO_HISTORY = { questions: [], seen: new Map() };
const question = (id, lanes, { answer = 1, critical = false, image = null, text = 'x'.repeat(48) } = {}) => ({ id, chapter: 1, text, options: Array.from({ length: lanes }, () => ''), answer, critical, image });
const QUESTIONS = [question(1, 2), question(2, 3, { answer: 2 }), question(3, 4, { answer: 4, critical: true }), question(4, 3)];
const IN_ORDER = { questions: [], seen: new Map([[2, 1], [3, 2], [4, 3]]) };
const run = (overrides = {}) => startRun({ questions: QUESTIONS, report: IN_ORDER, criticalFails: true, untimed: false, random: seeded(1), ...overrides });
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≈ ${expected}`);

/** Drive the run to the read phase of its current question. */
const toRead = (r) => tick(r, r.clock);
/** Tap option `option` twice: the first steers to its lane, the second (in that lane) goes. */
const pick = (r, option) => choose(choose(r, option), option);
/** Answer the current question with `option`, from wherever the run is, and return to the next read phase unless it ended. */
const answerWith = (r, option) => {
  const answered = pick(r.phase === 'read' ? r : toRead(r), option);
  return answered.end ? answered : toRead(tick(answered, answered.clock));
};
const rightOf = (r) => r.order[r.index].answer;
const wrongOf = (r) => (rightOf(r) % r.order[r.index].options.length) + 1;

for (const [name, q, level, seconds] of [
  ['a short question floors at 5 s', question(1, 2, { text: '' }), 1, 5],
  ['48 characters still read 5 s', question(1, 2), 1, 5],
  ['150 characters take 10 s', question(1, 2, { text: 'x'.repeat(150) }), 1, 10],
  ['an image adds 1.5 s', question(1, 2, { text: 'x'.repeat(150), image: 'a.webp' }), 1, 11.5],
  ['a long question caps at 40 s', question(1, 2, { text: 'x'.repeat(991) }), 1, 40],
  ['options count towards the length', { ...question(1, 2, { text: 'x'.repeat(126) }), options: ['x'.repeat(12), 'x'.repeat(12)] }, 1, 10],
  ['level 2 reads 97%', question(1, 2, { text: 'x'.repeat(150) }), 2, 9.7],
  ['level 6 reads 85%', question(1, 2, { text: 'x'.repeat(150) }), 6, 8.5],
  ['level 10 stays at 85%', question(1, 2, { text: 'x'.repeat(150) }), 10, 8.5],
]) {
  test(`readSeconds: ${name}`, () => close(readSeconds(q, level), seconds));
}

for (const [answered, level] of [[0, 1], [4, 1], [5, 2], [49, 10], [50, 10], [500, MAX_LEVEL]]) {
  test(`levelOf(${answered}) is ${level}`, () => assert.equal(levelOf(answered), level));
}

for (const [level, cruise, scroll] of [[1, 3, 1], [4, 2.5, 1.2], [10, 1.5, 1.6]]) {
  test(`level ${level} cruises ${cruise} s and scrolls ×${scroll}`, () => {
    close(cruiseSeconds(level), cruise);
    close(scrollFactor(level), scroll);
  });
}

test('cruising never drops under 1.5 s', () => assert.equal(cruiseSeconds(20), 1.5));

for (const [streak, times] of [[0, 1], [1, 1], [2, 1], [3, 2], [5, 2], [6, 3], [10, 3]]) {
  test(`multiplier(${streak}) is ×${times}`, () => assert.equal(multiplier(streak), times));
}

test('startRun: every question once, weak questions first, then the least answered, reproducible by seed', () => {
  const report = { questions: [{ question: QUESTIONS[3] }], seen: new Map([[4, 3], [1, 2], [3, 1]]) };
  const order = run({ report }).order.map((q) => q.id);
  assert.deepEqual(order, [4, 2, 3, 1]);
  const shuffled = run({ report: NO_HISTORY, random: seeded(7) }).order.map((q) => q.id);
  assert.deepEqual([...shuffled].sort(), [1, 2, 3, 4]);
  assert.deepEqual(run({ report: NO_HISTORY, random: seeded(7) }).order, run({ report: NO_HISTORY, random: seeded(7) }).order);
  assert.deepEqual([...new Set(run().order.map((q) => q.options.length))].sort(), [2, 3, 4]);
});

test('startRun: a fixed order (Thử thách hằng ngày) is kept as given and read from its first question', () => {
  const fixed = [QUESTIONS[2], QUESTIONS[0]];
  const r = run({ order: fixed, random: () => { throw new Error('no shuffle'); } });
  assert.deepEqual(r.order, fixed);
  assert.equal(r.read, readSeconds(QUESTIONS[2], 1));
});

test('startRun: three lanes, the middle one, three helmets, cruising toward the first question', () => {
  const r = run();
  assert.deepEqual({ ...r, order: undefined }, {
    order: undefined, index: 0, phase: 'cruise', clock: 3, read: readSeconds(r.order[0], 1), lane: 1, picked: null, lanes: 3, level: 1, lives: LIVES, score: 0, streak: 0, bestStreak: 0,
    answered: 0, right: 0, missed: [], last: null, end: null, untimed: false, criticalFails: true,
  });
  assert.equal(run({ untimed: true }).read, Infinity);
});

test('steer keeps the lane on the road', () => {
  const r = run();
  assert.equal(steer(r, -1).lane, 0);
  assert.equal(steer(steer(r, -1), -1).lane, 0);
  assert.equal(steer(steer(r, 1), 1).lane, 2);
  assert.equal(stopRun(r).lane, steer(stopRun(r), 1).lane, 'no steering once over');
});

test('the road narrows and widens with the question, and the bike moves to the rightmost lane that is left', () => {
  const four = run({ questions: [question(1, 4), question(2, 2)] });
  const reading = steer(steer(toRead(four), 1), 1);
  assert.deepEqual([reading.phase, reading.lanes, reading.lane], ['read', 4, 3]);
  const next = toRead(tick(go(reading), WRONG));
  assert.deepEqual([next.lanes, next.lane], [2, 1]);
  const cruising = tick(go(next), WRONG);
  assert.equal(cruising.end, 'done');
  const between = tick(go(toRead(run())), WRONG);
  assert.deepEqual([between.phase, between.lanes], ['cruise', 3]);
});

test('tick moves cruise → read → result → cruise on time, and the clock counts down', () => {
  const r = run();
  assert.equal(tick(r, 1).clock, 2);
  const reading = tick(r, 3);
  assert.deepEqual([reading.phase, reading.clock], ['read', reading.read]);
  assert.equal(tick(reading, 1).clock, reading.read - 1);
  const result = tick(reading, reading.read);
  assert.deepEqual([result.phase, result.clock, result.answered], ['result', WRONG, 1]);
  assert.equal(tick(result, RESULT).phase, 'result');
  const next = tick(result, WRONG);
  assert.deepEqual([next.phase, next.index, next.clock, next.read], ['cruise', 1, 3, readSeconds(next.order[1], 1)]);
});

test('when the reading time runs out the lane the bike is in is the answer, with no early bonus', () => {
  const reading = toRead(run());
  const timedOut = tick(steer(reading, -1), reading.read + 5);
  assert.deepEqual(timedOut.last, { id: 1, chosen: 1, right: true, points: 100, critical: false });
});

test('untimed: the bike waits before the gate until the learner goes, and earns no early bonus', () => {
  const reading = toRead(run({ untimed: true }));
  const waited = tick(reading, 1000);
  assert.deepEqual([waited.phase, waited.answered, waited.clock], ['read', 0, Infinity]);
  const right = pick(waited, rightOf(waited));
  assert.equal(right.last.points, 100);
});

test('going early earns up to 50 on top of the streak points', () => {
  const reading = toRead(run());
  const instant = pick(reading, rightOf(reading));
  assert.equal(instant.last.points, 150);
  const half = pick(tick(reading, reading.read / 2), rightOf(reading));
  assert.equal(half.last.points, 125);
});

test('choose: the first pick only steers, even to the lane the bike is in; the same pick again in that lane goes; a new question forgets the pick; go answers in the lane the bike is in', () => {
  const reading = toRead(run());
  const here = choose(reading, reading.lane + 1);
  assert.deepEqual([here.lane, here.phase, here.answered, here.picked], [reading.lane, 'read', 0, reading.lane + 1]);
  const other = reading.lane ? 1 : 2;
  const steered = choose(here, other);
  assert.deepEqual([steered.lane, steered.phase, steered.answered, steered.picked], [other - 1, 'read', 0, other]);
  assert.equal(choose(steer(steered, 1), other).answered, 0, 'steered away by arrow, the pick only steers back');
  const crossed = choose(steered, other);
  assert.equal(crossed.last.chosen, other);
  assert.equal(toRead(tick(crossed, crossed.clock)).picked, null);
  assert.equal(go(steer(reading, -1)).last.chosen, 1);
});

test('the verdict stays 1.5 s after a right answer and 3.5 s after a wrong one', () => {
  const reading = toRead(run());
  assert.equal(pick(reading, rightOf(reading)).clock, RESULT);
  assert.equal(pick(reading, wrongOf(reading)).clock, WRONG);
});

const cruising = (r) => r;
for (const [name, phase, act] of [
  ['choose outside the options', toRead, (r) => choose(r, 9)], ['choose 0', toRead, (r) => choose(r, 0)], ['choose a fraction', toRead, (r) => choose(r, 1.5)],
  ['choose while cruising', cruising, (r) => choose(r, 1)], ['go while cruising', cruising, go], ['go while showing a result', (r) => go(toRead(r)), go], ['go once over', stopRun, go],
]) {
  test(`${name} changes nothing`, () => {
    const r = phase(run());
    assert.equal(act(r), r);
  });
}

test('answered rises once per question and last is that question; streaks multiply, a miss costs a helmet and the streak', () => {
  const many = Array.from({ length: 12 }, (_, i) => question(i + 1, 3, { answer: 2 }));
  let r = run({ questions: many, untimed: true });
  const points = [];
  for (let i = 0; i < 7; i += 1) {
    const id = r.order[r.index].id;
    r = answerWith(r, 2);
    assert.equal(r.answered, i + 1);
    assert.equal(r.last.id, id);
    points.push(r.last.points);
  }
  assert.deepEqual(points, [100, 100, 200, 200, 200, 300, 300]);
  assert.deepEqual([r.score, r.streak, r.right, r.level], [1400, 7, 7, 2]);
  r = answerWith(r, 1);
  assert.deepEqual([r.last.right, r.last.points, r.score, r.streak, r.bestStreak, r.lives], [false, 0, 1400, 0, 7, LIVES - 1]);
  assert.deepEqual(r.missed, [{ id: r.last.id, chosen: 1 }]);
});

test('three misses end the run on helmets, the misses kept in the order met', () => {
  let r = run({ criticalFails: false, untimed: true });
  const met = [];
  for (let i = 0; i < 3; i += 1) {
    const reading = r.phase === 'read' ? r : toRead(r);
    met.push({ id: reading.order[reading.index].id, chosen: wrongOf(reading) });
    r = answerWith(reading, wrongOf(reading));
  }
  assert.deepEqual([r.end, r.phase, r.lives, r.answered], ['lives', 'over', 0, 3]);
  assert.deepEqual(r.missed, met);
});

for (const [criticalFails, end] of [[true, 'critical'], [false, null]]) {
  test(`a missed critical question ${criticalFails ? 'ends the run at once' : 'only costs a helmet'} under criticalFails ${criticalFails}`, () => {
    const r = pick(toRead(run({ questions: [question(1, 4, { answer: 4, critical: true }), question(2, 2)], criticalFails })), 1);
    assert.deepEqual([r.end, r.lives, r.last.critical], [end, LIVES - 1, criticalFails]);
  });
}

test('answering the last question ends the run as done; stopRun ends it as stopped; nothing moves after the end', () => {
  const done = pick(toRead(run({ questions: [question(1, 2)] })), 1);
  assert.deepEqual([done.end, done.phase, done.score], ['done', 'over', 150]);
  const stopped = stopRun(run());
  assert.deepEqual([stopped.end, stopped.phase], ['stopped', 'over']);
  for (const over of [done, stopped]) {
    assert.equal(tick(over, 10), over);
    assert.equal(stopRun(over), over);
    assert.equal(choose(over, 1), over);
  }
});

test('the run never changes the run it was given', () => {
  const r = run();
  const frozen = structuredClone(r);
  go(choose(tick(steer(tick(r, 3), 1), 1), 1));
  stopRun(r);
  assert.deepEqual(r, frozen);
});

test('a run with no question is over at once, and a tick without a real time does nothing', () => {
  const empty = startRun({ questions: [], report: { seen: new Map(), questions: [] }, criticalFails: true, untimed: false, random: () => 0 });
  assert.deepEqual([empty.phase, empty.end], ['over', 'done']);
  const run = startRun({ questions: [{ id: 1, chapter: 1, text: 'a', options: ['x', 'y'], answer: 1, critical: false, image: null }], report: { seen: new Map(), questions: [] }, criticalFails: true, untimed: false, random: () => 0 });
  for (const bad of [NaN, -1, undefined]) assert.equal(tick(run, bad), run, String(bad));
});
