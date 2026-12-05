import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rideBest, rideExercises, rideFaultRows, rideRecord, rideSpeeds, rideTrack, ridePassed, startRide, tickRide } from '../../../src/web/business/ride-sim.js';
import { dataIds, readData } from '../../helpers.mjs';

const fault = (id, points, text = id) => ({ id, text, points, every: 'once', exempt: [] });
const RULE = {
  start: 100, passMark: 80, extra: [],
  general: [fault('line', 5), fault('bar', 5), fault('out', null), fault('unfinished', null)],
  exercises: [{ no: 1, faults: [] }, { no: 3, faults: [] }, { no: 6, faults: [fault('wrongShape', null), fault('line', 5), { ...fault('lineHeld', 5), every: '5s' }] }],
};
const MOTO = {
  kind: 'motorbike',
  exercises: [{ no: 1 }, { no: 3 }],
  marks: [
    { kind: 'line', d: 'M0 9 L30 9' },
    { kind: 'line', d: 'M0 11 L30 11' },
    { kind: 'line', d: 'M2 8 L2 12' },
    { kind: 'bar', d: 'M10 10.6 L10 11' },
    { kind: 'line', d: 'M15 12 L16 12 L16 13 L15 12 Z' },
    { kind: 'bump', d: 'M20 9 L20.2 9 L20.2 11 L20 11 Z' },
    { kind: 'line', d: 'M100 100 L101 100' },
  ],
  path: { segments: [{ dir: 1, pieces: [{ d: 'M0 10 H30' }] }, { dir: 1, pieces: [{ d: 'M0 40 H5' }] }, { dir: 1, pieces: [{ d: 'M0 10 H8' }] }] },
};
const CAR = {
  route: 'M0 0 H100', branches: [], lanes: { width: 3.9, line: 0.1, twoLane: [] },
  car: { length: 4.4, width: 1.7, wheelbase: 2.6, track: 1.5, tyre: 0.185, turnRadius: 5.1 },
  exercises: [{ no: 6 }],
  path: { fillet: 4, segments: [{ dir: 1, pieces: [{ route: [[0, 0], 'ex6'] }, { traj: 'ex6' }] }], trajectories: { ex6: Array.from({ length: 201 }, (_, k) => [20 + k * 0.2, 0, 0]) } },
};

const ride = (course, no, level = 1) => startRide(rideTrack(course, no), RULE, level);
const until = (start, input, stop) => {
  let r = start;
  while (!r.end && !stop(r)) r = tickRide(r, 0.1, input);
  return r;
};
const ids = (r) => r.faults.map((f) => f.id);
const nudge = (r, patch) => tickRide({ ...r, ...patch }, 0.001, 0);

test('rideExercises: motorbike 1 and 3, car 6 with its trajectory, nothing without a sample path', () => {
  for (const [course, expected] of [
    [null, []], [{ kind: 'motorbike', exercises: [{ no: 1 }] }, []], [MOTO, [1, 3]], [{ ...MOTO, exercises: [{ no: 1 }, { no: 2 }] }, [1]],
    [CAR, [6]], [{ ...CAR, path: { ...CAR.path, trajectories: undefined } }, []], [{ ...CAR, exercises: [{ no: 4 }] }, []],
  ]) assert.deepEqual(rideExercises(course), expected);
});

test('rideTrack: the exercise stretch of the sample path, the lines near it, never the start line it crosses or a bump', () => {
  const bike = rideTrack(MOTO, 1);
  assert.deepEqual([bike.kind, bike.no, bike.path[0], bike.path.at(-1).x], ['motorbike', 1, { x: 0, y: 10, h: 0 }, 30]);
  assert.deepEqual(bike.edges.map((e) => [e.id, e.key]), [['line', 0], ['line', 1], ['bar', 3], ['line', 4]]);
  assert.equal(bike.road, null);
  assert.equal(rideTrack(MOTO, 3).path.at(-1).x, 8);
  const auto = rideTrack(CAR, 6);
  assert.deepEqual([auto.kind, Math.round(auto.path[0].x), auto.path.at(-1).x, auto.edges.length], ['car', 14, 60, 0]);
  assert.ok(auto.road.segs.length > 0 && auto.road.limit > 1.8 && auto.road.limit < 1.81);
});

test('startRide: the first pose, the rule set start score, a faster speed each level, the motorbike from 1.2 m/s', () => {
  assert.equal(rideSpeeds(MOTO)[0], 1.2);
  for (const course of [MOTO, CAR]) {
    const speeds = rideSpeeds(course);
    assert.equal(speeds.length, 3);
    assert.ok(speeds.every((s, i) => !i || s > speeds[i - 1]));
    assert.equal(ride(course, course === MOTO ? 1 : 6, 3).speed, speeds[2]);
  }
  assert.deepEqual((({ x, y, h, score, faults, end }) => ({ x, y, h, score, faults, end }))(ride(MOTO, 1)), { x: 0, y: 10, h: 0, score: 100, faults: [], end: null });
});

test('riding straight along a straight exercise finishes with 100 and passes; a finished ride does not move', () => {
  for (const [course, no] of [[MOTO, 1], [MOTO, 3], [CAR, 6]]) {
    const done = until(ride(course, no, 3), 0, () => false);
    assert.deepEqual([done.end, done.score, done.faults, ridePassed(done)], ['done', 100, [], true]);
    assert.equal(tickRide(done, 1, 1), done);
  }
});

test('the lock ramps in over 0.6 s held; flipping sides starts the ramp half way; letting go centres', () => {
  const start = ride(MOTO, 1);
  const lock = start.track.steerMax;
  const half = tickRide(start, 0.3, 1);
  assert.ok(Math.abs(half.steer - lock / 2) < 1e-9 && half.h > 0);
  assert.ok(Math.abs(tickRide(half, 0.5, 1).steer - lock) < 1e-9);
  assert.equal(tickRide(start, 0.3, 9).steer, half.steer);
  assert.ok(Math.abs(tickRide(start, 0.3, -1).steer + lock / 2) < 1e-9);
  const right = tickRide(start, 1, 1);
  const left = tickRide(right, 0.1, -1);
  assert.ok(Math.abs(left.pressed - 0.4) < 1e-9 && left.steer < right.steer);
  assert.ok(Math.abs(tickRide(tickRide(right, 0.1, 0), 0.1, -1).pressed - 0.1) < 1e-9, 'through straight: from nothing');
  const released = tickRide(right, 0.25, 0);
  assert.ok(Math.abs(released.steer - right.steer * 0.6) < 1e-9);
  assert.equal(released.pressed, 0);
});

test('touching a line or a bar costs its points once, again only after leaving it', () => {
  const start = ride(MOTO, 1);
  const on = nudge(start, { y: 10.97 });
  assert.deepEqual([ids(on), on.score, on.touching], [['line'], 95, [1]]);
  const still = nudge(on, {});
  assert.equal(still.faults.length, 1);
  const off = nudge(still, { y: 10 });
  assert.deepEqual(off.touching, []);
  const again = nudge(off, { y: 10.97 });
  assert.deepEqual([ids(again), again.score], [['line', 'line'], 90]);
  assert.equal(nudge({ ...off, score: 3 }, { y: 10.97 }).score, 0);
  const bar = nudge(start, { x: 10, y: 10.175, h: Math.PI / 2, index: 50 });
  assert.deepEqual([ids(bar), bar.score], [['bar'], 95]);
});

test('steering off the figure is đình chỉ: lines touched on the way, then out, and the ride fails', () => {
  const gone = until(ride(MOTO, 1), 1, () => false);
  assert.deepEqual([gone.end, ids(gone)[0], ids(gone).at(-1), gone.faults.at(-1).points, ridePassed(gone)], ['stopped', 'line', 'out', null, false]);
});

test('falling 2 m back along the sample path or 8 s without getting further is đình chỉ', () => {
  const moving = until(ride(MOTO, 1), 0, (r) => r.index > 60);
  for (const patch of [{ x: moving.x - 3 }, { farAt: moving.t - 9 }]) {
    const lost = nudge(moving, patch);
    assert.deepEqual([lost.end, ids(lost)], ['stopped', ['unfinished']]);
  }
  const car6 = until(ride(CAR, 6), 0, (r) => r.index > 60);
  assert.deepEqual(ids(nudge(car6, { farAt: car6.t - 9 })), ['wrongShape']);
});

test('rideBest reads the saved record; rideRecord saves a finished ride that beats it, never a đình chỉ', () => {
  for (const [saved, best] of [[undefined, null], [{}, null], [{ best: 0 }, 0], [{ best: 95 }, 95]]) assert.equal(rideBest(saved), best);
  const done = { end: 'done', score: 90 };
  for (const [saved, ride, record] of [[undefined, done, { best: 90 }], [{ best: 85 }, done, { best: 90 }], [{ best: 90 }, done, null], [{ best: 95 }, done, null], [{}, { end: 'stopped', score: 100 }, null], [undefined, { end: 'done', score: 0 }, { best: 0 }]]) assert.deepEqual(rideRecord(saved, ride), record);
});

test('rideFaultRows merges repeated faults into one row with the count, the total points and the first time', () => {
  const f = (id, text, points, t) => ({ id, text, points, t });
  assert.deepEqual(rideFaultRows([f('line', 'Đè vạch', 5, 2), f('bar', 'Chạm cọc', 5, 3), f('line', 'Đè vạch', 5, 7), f('out', 'Ra ngoài', null, 9)]), [
    { ...f('line', 'Đè vạch', 10, 2), count: 2 }, { ...f('bar', 'Chạm cọc', 5, 3), count: 1 }, { ...f('out', 'Ra ngoài', null, 9), count: 1 },
  ]);
  assert.deepEqual(rideFaultRows([]), []);
});

test('a finished ride under the pass mark fails', () => {
  const low = until({ ...ride(MOTO, 3), score: 75 }, 0, () => false);
  assert.deepEqual([low.end, ridePassed(low)], ['done', false]);
});

test('car: either limit line is Đè vạch, still on it after 5 s is Bánh xe còn đè vạch, leaving the road is Đi sai hình', () => {
  for (const input of [-1, 1]) {
    const gone = until(ride(CAR, 6), input, () => false);
    assert.deepEqual([gone.end, ids(gone)[0], ids(gone).at(-1)], ['stopped', 'line', 'wrongShape']);
    assert.ok(gone.faults.some((f) => f.id === 'line'));
  }
  const hugging = until({ ...ride(CAR, 6), y: 1.1 }, 0, (r) => r.t > 11);
  assert.deepEqual(ids(hugging), ['line', 'lineHeld', 'lineHeld']);
  assert.equal(hugging.score, 85);
});

const courses = dataIds.flatMap((id) => {
  const { simulator } = readData(id, 'module.json');
  const course = simulator?.course && readData(id, simulator.course);
  return course && rideExercises(course).length ? [{ id, rules: simulator.rules, course }] : [];
});
const DT = 0.05;
const EXACT = { inputs: [-1, -0.5, 0, 0.5, 1], horizon: 0.6, split: 0.3, delay: 0 };
const KEYS = { inputs: [-1, 0, 1], horizon: 0.9, split: 0.5, delay: 3 };

/** A rider who looks `horizon` seconds ahead, tries every input then every other after `split`, and starts the one that keeps the vehicle closest to the sample path (lines ignored while predicting). */
function bot(r, ghost, { inputs, horizon, split }) {
  let best = 0;
  let cost = Infinity;
  for (const input of inputs) for (const then of inputs) {
    let p = { ...r, track: ghost };
    let c = 0;
    for (let t = 0; t < horizon; t += DT) {
      p = tickRide(p, DT, t < split ? input : then);
      const pose = ghost.path[p.index];
      c += (p.x - pose.x) ** 2 + (p.y - pose.y) ** 2 + (0.3 * Math.atan2(Math.sin(p.h - pose.h), Math.cos(p.h - pose.h))) ** 2;
    }
    if (c < cost) [best, cost] = [input, c];
  }
  return best;
}

/** The whole ride with the bot's choice applied `delay` steps of 0.05 s later. */
function drive(track, rule, level, rider) {
  const ghost = { ...track, edges: [], road: null };
  const queue = Array(rider.delay).fill(0);
  let r = startRide(track, rule, level);
  while (!r.end) {
    queue.push(bot(r, ghost, rider));
    r = tickRide(r, DT, queue.shift());
  }
  return r;
}

/** A plain person: aims at the sample path 1.5 m ahead, holds ← or → while it is more than about 9° off to one side, reacts 150 ms late. */
function pursue(track, rule, level) {
  const along = track.path.reduce((acc, p, i) => [...acc, i ? acc[i - 1] + Math.hypot(p.x - track.path[i - 1].x, p.y - track.path[i - 1].y) : 0], []);
  const queue = [0, 0, 0];
  let r = startRide(track, rule, level);
  while (!r.end) {
    const aim = track.path[along.findIndex((d) => d >= along[r.index] + 1.5)] ?? track.path.at(-1);
    const off = Math.atan2(Math.sin(Math.atan2(aim.y - r.y, aim.x - r.x) - r.h), Math.cos(Math.atan2(aim.y - r.y, aim.x - r.x) - r.h));
    queue.push(Math.abs(off) < 0.15 ? 0 : Math.sign(off));
    r = tickRide(r, DT, queue.shift());
  }
  return r;
}

const FAIR = { motorbike: [[1, 1], [3, 3]], car: [[6, 2]] };

test('real data has courses to ride: A1 and A (bài 1, 3), B (bài 6)', { skip: !dataIds.length }, () => {
  assert.deepEqual(Object.fromEntries(courses.map(({ id, course }) => [id, rideExercises(course)])), Object.fromEntries(courses.map(({ id, course }) => [id, course.kind === 'motorbike' ? [1, 3] : [6]])));
  assert.ok(courses.some((c) => c.course.kind === 'motorbike') && courses.some((c) => c.course.kind !== 'motorbike'));
});

test('A1 bài 1 at Chậm: a plain rider aiming 1.5 m ahead on the keys, 150 ms late, passes with at least 80', { skip: !dataIds.includes('a1') }, () => {
  const { course, rules } = courses.find((c) => c.id === 'a1');
  const r = pursue(rideTrack(course, 1), rules.at(-1), 1);
  assert.ok(r.end === 'done' && r.score >= 80, `${r.end} ${r.score} ${ids(r)}`);
});

for (const { id, rules, course } of courses) {
  for (const no of rideExercises(course)) {
    const track = rideTrack(course, no);
    test(`${id} bài ${no}: the sample path itself touches no line`, () => {
      const start = startRide(track, rules[0], 1);
      for (const [index, pose] of track.path.entries()) assert.deepEqual(nudge(start, { ...pose, index }).touching, [], `pose ${index}`);
    });
    for (const level of [1, 2, 3]) {
      test(`${id} bài ${no}, level ${level}: a bot riding along the sample path passes with 100`, () => {
        const r = drive(track, rules.at(-1), level, EXACT);
        assert.deepEqual([r.end, r.score, ids(r), ridePassed(r)], ['done', 100, [], true]);
      });
    }
  }
  for (const [no, level] of FAIR[course.kind === 'motorbike' ? 'motorbike' : 'car']) {
    test(`${id} bài ${no}, level ${level}: a rider on the keys reacting 150 ms late still passes with at least 80`, () => {
      const r = drive(rideTrack(course, no), rules.at(-1), level, KEYS);
      assert.ok(r.end === 'done' && r.score >= 80, `${r.end} ${r.score} ${ids(r)}`);
    });
  }
}
