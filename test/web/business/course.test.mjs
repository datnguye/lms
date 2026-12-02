import assert from 'node:assert/strict';
import { test } from 'node:test';
import { corners, createRoad, roadOutline, crossedLine, filletPath, heightAt, inRect, lightPhase, nearestIndex, resample, samplePath, stopGap, tubeGap, wheelGaps, wheelPaths, wrapAngle } from '../../../src/web/business/course.js';

const SLOPE = { foot: [0, 50], dir: [1, 0], up: 10, top: 5, down: 10, grade: 0.1, width: 6 };
const COURSE = {
  route: 'M0 0 H100',
  branches: ['M0 30 H100'],
  lanes: { width: 4, line: 0.2, twoLane: [{ from: [20, 0], to: [80, 0], taperIn: 10, taperOut: 10 }, { from: [0, 0], to: [10, 0], taperIn: 0, taperOut: 0 }] },
  car: { length: 4, width: 2, wheelbase: 2, track: 1.6, tyre: 0.2 },
  open: [[60, -1, 70, 2]],
  tubeWidth: 0.2,
  exercises: [{ tubes: [[0, 5, 10, 5]], slope: SLOPE }, { cycle: [['red', 10], ['green', 10], ['amber', 3]] }],
};
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const length = (pts) => pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

test('samplePath splits straights by step, or keeps only their ends', () => {
  assert.deepEqual(samplePath('M0 0 H2 V1', 1), [[0, 0], [1, 0], [2, 0], [2, 1]]);
  assert.deepEqual(samplePath('M0 0 H2 V1', 1, false), [[0, 0], [2, 0], [2, 1]]);
  assert.deepEqual(samplePath('M0 0 L1 1 2 2', 10), [[0, 0], [1, 1], [2, 2]]);
});

for (const [large, sweep, turns] of [[0, 0, 0.25], [0, 1, 0.25], [1, 0, 0.75], [1, 1, 0.75]]) {
  test(`samplePath follows an SVG arc (large ${large}, sweep ${sweep}) on its circle`, () => {
    const pts = samplePath(`M0 0 A5 5 0 ${large} ${sweep} 5 5`, 0.25);
    assert.deepEqual(pts.at(-1).map((v) => Math.round(v * 1e6) / 1e6), [5, 5]);
    close(length(pts), 2 * Math.PI * 5 * turns, 0.05);
    const centre = sweep === large ? [5, 0] : [0, 5];
    for (const p of pts) close(Math.hypot(p[0] - centre[0], p[1] - centre[1]), 5, 5e-3);
  });
}

test('an arc too small for its ends grows to a half circle', () => {
  close(length(samplePath('M0 0 A1 1 0 0 1 10 0', 0.1)), 5 * Math.PI, 0.02);
});

test('cubic, smooth and quadratic curves pass through their ends; S mirrors the last control point', () => {
  const smooth = samplePath('M0 0 C0 10 10 10 10 0 S20 -10 20 0', 0.5);
  assert.ok(smooth.some(([, y]) => y < -7) && smooth.some(([, y]) => y > 7));
  close(smooth.at(-1)[0], 20);
  const alone = samplePath('M0 0 S10 10 10 0', 0.5);
  assert.ok(Math.max(...alone.map(([, y]) => y)) > 2);
  const quad = samplePath('M0 0 Q5 10 10 0', 0.5);
  close(Math.max(...quad.map(([, y]) => y)), 5, 0.05);
});

test('filletPath rounds a right angle with the given radius and keeps gentle bends', () => {
  const pts = filletPath([[0, 0], [10, 0], [10, 10]], 4);
  assert.deepEqual(pts[1], [6, 0]);
  assert.deepEqual(pts.at(-2).map(Math.round), [10, 4]);
  assert.deepEqual(filletPath([[0, 0], [10, 0], [20, 1]], 4), [[0, 0], [10, 0], [20, 1]]);
});

test('resample spaces points evenly and nearestIndex finds the closest', () => {
  const pts = resample([[0, 0], [0.3, 0], [1, 0]], 0.25);
  assert.deepEqual(pts.map(([x]) => Math.round(x * 100) / 100), [0, 0.25, 0.5, 0.75, 1]);
  assert.equal(nearestIndex(pts, [0.7, 3]), 3);
  close(wrapAngle(3 * Math.PI), Math.PI);
});

test('the road side is the distance from the right-lane centreline, the left side counting past the extra lane', () => {
  const road = createRoad(COURSE);
  close(road.side(50, 1.5), 1.5);
  close(road.side(50, -1), 1 - 4);
  close(road.side(25, -1), 1 - 2);
  close(road.side(5, -1), 1 - 4);
  close(road.side(50, 29), 1 - 4);
  close(road.side(102, 2), Math.hypot(2, 2));
  assert.equal(road.side(500, 500), 9);
});

test('roadOutline samples the route with its extra lane and every branch at full width', () => {
  const [route, branch] = roadOutline(COURSE, 10);
  assert.deepEqual(route.pts.map(([x]) => x), [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  assert.deepEqual(route.ext, [4, 4, 0, 4, 4, 4, 4, 4, 0, 0, 0]);
  assert.deepEqual(branch.ext, branch.pts.map(() => 4));
});

test('corners place the bumper, axles and wheels around a pose', () => {
  const c = corners(COURSE.car, { x: 10, y: 10, h: Math.PI / 2 });
  assert.deepEqual(c.front.map(Math.round), [10, 12]);
  assert.deepEqual(c.wheels[0].map((v) => Math.round(v * 10) / 10), [10.8, 11]);
  assert.deepEqual(c.box[3].map((v) => Math.round(v * 10) / 10), [9, 8]);
  assert.ok(inRect([1, 1], [0, 0, 2, 2]) && !inRect([3, 1], [0, 0, 2, 2]));
});

test('wheelGaps measure tyre edge to the line, null in an open area; tubeGap to the nearest tube', () => {
  const road = createRoad(COURSE);
  const gaps = wheelGaps(COURSE, road, { x: 50, y: 0, h: 0 });
  close(gaps.right, 1.9 - 0.8 - 0.1);
  close(gaps.left, 1.9 - (0.8 - 4) - 0.1);
  assert.deepEqual(wheelGaps(COURSE, road, { x: 65, y: 0, h: 0 }), { left: null, right: null });
  close(tubeGap(COURSE, { x: 5, y: 2, h: 0 }), 5 - 2.8 - 0.1 - 0.1);
});

test('crossedLine needs the segment to pass through the line', () => {
  assert.ok(crossedLine([0, -1], [0, 1], [-1, 0, 1, 0]));
  assert.ok(!crossedLine([0, -1], [0, -0.5], [-1, 0, 1, 0]));
  assert.ok(!crossedLine([5, -1], [5, 1], [-1, 0, 1, 0]));
});

for (const [x, y, z] of [[5, 50, 0.5], [12, 51, 1], [20, 50, 0.5], [30, 50, 0], [-1, 50, 0], [5, 60, 0]]) {
  test(`heightAt (${x}, ${y}) is ${z} m`, () => close(heightAt(COURSE, x, y), z));
}

test('heightAt is flat on a course with no slope', () => assert.equal(heightAt({ exercises: [] }, 5, 50), 0));

for (const [t, colour] of [[0, 'red'], [12, 'green'], [21, 'amber'], [23, 'red'], [45.5, 'amber']]) {
  test(`lightPhase at ${t} s is ${colour}`, () => assert.equal(lightPhase(COURSE, t), colour));
}

test('wheelPaths run 7 m ahead from each wheel, curving with the steer, behind when reversing', () => {
  const pose = { x: 10, y: 0, h: 0 };
  const [fl, fr, rl, rr] = wheelPaths(COURSE.car, pose, 0, false);
  assert.equal(fl.length, 36);
  assert.deepEqual([fl[0], fr[0], rl[0], rr[0]].map((p) => p.map((v) => Math.round(v * 10) / 10)), [[11, -0.8], [11, 0.8], [9, -0.8], [9, 0.8]]);
  close(rl.at(-1)[0], 16);
  close(wheelPaths(COURSE.car, pose, 0, true)[2].at(-1)[0], 2);
  assert.ok(wheelPaths(COURSE.car, pose, 0.4, false)[0].at(-1)[1] > 1);
});

const STOPS = { car: COURSE.car, exercises: [{ lines: { stop: [[20, -2, 20, 2]] } }, { lines: {} }] };
for (const [label, pose, gap] of [
  ['heading into a stop line', { x: 10, y: 0, h: 0 }, 8],
  ['past it', { x: 21, y: 0, h: 0 }, null],
  ['facing away', { x: 10, y: 0, h: Math.PI }, null],
  ['across it', { x: 10, y: 0, h: Math.PI / 2 }, null],
  ['beside its end', { x: 10, y: 5, h: 0 }, null],
  ['too far', { x: -10, y: 0, h: 0 }, null],
]) {
  test(`stopGap ${label}: ${gap}`, () => {
    const found = stopGap(STOPS, pose);
    if (gap === null) assert.equal(found, null);
    else close(found, gap);
  });
}
