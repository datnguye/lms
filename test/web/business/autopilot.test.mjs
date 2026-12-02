import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advance, buildPath, buildPlan, fillRule, guideCard, limitText, poseAt, startRun, turnsText, wheelDeg } from '../../../src/web/business/autopilot.js';
import { corners, createRoad, crossedLine, inRect, lightPhase, tubeGap, wheelGaps } from '../../../src/web/business/course.js';
import { fixtureSimModule, realSimModule } from '../../helpers.mjs';

const SIM = realSimModule();
const sim = { skip: !SIM };
const [TT12, TT108] = SIM?.simulator.rules ?? [];
const CAR = { steerMax: 0.6, wheelTurns: 1.5 };

/** Drive a plan to the end in 50 ms ticks, collecting every event with the run at that moment. */
function runToEnd(plan, options) {
  let run = startRun(plan);
  const events = [];
  for (let tick = 0; !run.done && tick < 30000; tick += 1) {
    const out = advance(plan, run, 0.05, options);
    run = out.run;
    events.push(...out.events.map((event) => ({ ...event, run })));
  }
  return { run, events };
}

const FX = fixtureSimModule();
const [FX12, FX108] = FX.simulator.rules;
const fxRuns = Object.fromEntries(['manual', 'automatic'].map((gearbox) => [gearbox, runToEnd(buildPlan(FX.course, gearbox, FX12))]));

for (const gearbox of ['manual', 'automatic']) {
  test(`fixture, ${gearbox}: the run announces then enters every exercise in order, waits for the green light, and ends`, () => {
    const { run, events } = fxRuns[gearbox];
    const order = FX.course.order.slice(1);
    assert.ok(run.done);
    assert.deepEqual(events.filter((e) => e.type === 'enter').map((e) => e.no), order);
    assert.deepEqual(events.filter((e) => e.type === 'announce').map((e) => e.no), order);
    assert.deepEqual(events.filter((e) => e.type === 'enter' && e.yellow).map((e) => e.no), order.filter((no) => FX.course.exercises[no - 1].yellow));
    const green = events.find((e) => e.type === 'step' && e.step.green);
    const after = events.find((e) => e.type === 'step' && e.index === green.index + 1);
    assert.equal(lightPhase(FX.course, after.run.t), 'green');
    assert.equal(events.filter((e) => e.type === 'step').length, buildPlan(FX.course, gearbox, FX12).steps.length);
    assert.equal(events.at(-1).type, 'done');
  });
}

test('fixture: the gearbox picks the steps, the automatic overrides and the first gear; texts take the rule numbers', () => {
  const manual = buildPlan(FX.course, 'manual', FX12);
  const automatic = buildPlan(FX.course, 'automatic', FX108);
  assert.equal(manual.steps.length, automatic.steps.length);
  assert.deepEqual([manual.steps[1].text, automatic.steps[1].text], ['Vào số 1', 'Cần số D']);
  assert.deepEqual([manual.steps[1].set.gear, automatic.steps[1].set.gear], ['1', 'D']);
  assert.ok(manual.steps.some((s) => s.set?.clutchPulse) && !automatic.steps.some((s) => s.set?.clutchPulse));
  assert.deepEqual([startRun(manual).gear, startRun(automatic).gear], ['N', 'P']);
  assert.equal(manual.steps[5].text, 'Dừng dưới 50 cm');
  assert.equal(automatic.steps.find((s) => s.green).text, 'Chờ đèn xanh dưới 100 cm');
  assert.equal(manual.steps.find((s) => s.set?.clutchPulse).text, 'Lên số 2, quá 24 km/h');
  assert.equal(manual.steps.at(-2).to, manual.path.poses.length - 1);
  assert.equal(manual.steps[10].to, manual.path.marks[2] - 1);
});

test('fixture: a gear change holds the clutch down for its clutchPulse, then lets it up', () => {
  const plan = buildPlan(FX.course, 'manual', FX12);
  const change = plan.steps.findIndex((s) => s.set?.clutchPulse);
  let run = startRun(plan);
  while (run.step < change) run = advance(plan, run, 0.05).run;
  const clutch = [];
  for (let i = 0; i < 40; i += 1) {
    run = advance(plan, run, 0.05).run;
    clutch.push(run.clutch);
  }
  assert.ok(clutch.slice(0, 9).every((c) => c === 1), clutch.join());
  assert.ok(clutch.slice(12).every((c) => c < 1), clutch.join());
});

test('fixture: a step begins once even when frames bring no time (first frame, resume)', () => {
  const plan = buildPlan(FX.course, 'manual', FX12);
  const first = advance(plan, startRun(plan), 0);
  assert.equal(first.events.length, 1);
  assert.deepEqual(advance(plan, first.run, 0).events, []);
});

test('fixture: an act step waits for the examiner voice, at most 8 s past its time', () => {
  const plan = buildPlan(FX.course, 'manual', FX12);
  let run = startRun(plan);
  for (let i = 0; i < 100; i += 1) run = advance(plan, run, 0.05, { voiceBusy: true }).run;
  assert.equal(run.step, 0);
  for (let i = 0; i < 70; i += 1) run = advance(plan, run, 0.05, { voiceBusy: true }).run;
  assert.equal(run.step, 1);
  assert.equal(run.belt, true);
});

test('fixture: a finished run does not move', () => {
  const plan = buildPlan(FX.course, 'manual', FX12);
  const { run } = fxRuns.manual;
  assert.deepEqual(advance(plan, run, 1), { run, events: [] });
});

test('fixture: the guide card fills the rule numbers and the time limit', () => {
  const card = guideCard(FX.course, FX108, 5);
  assert.equal(card.limit, '20 giây');
  assert.match(card.steps[0], /không quá 100 cm/);
  assert.equal(guideCard(FX.course, FX12, 7).limit, '2 phút');
  assert.equal(guideCard(FX.course, FX12, 2).limit, null);
  assert.equal(guideCard(FX.course, FX12, 2).faults.length, 2);
});

const runs = SIM ? Object.fromEntries(['manual', 'automatic'].map((gearbox) => [gearbox, runToEnd(buildPlan(SIM.course, gearbox, TT12))])) : {};

for (const gearbox of ['manual', 'automatic']) {
  test(`${gearbox}: the run announces then enters every exercise in the course order, and ends`, sim, () => {
    const { run, events } = runs[gearbox];
    const order = SIM.course.order.slice(1);
    assert.ok(run.done);
    assert.deepEqual(events.filter((e) => e.type === 'enter').map((e) => e.no), order);
    assert.deepEqual(events.filter((e) => e.type === 'announce').map((e) => e.no), order);
    for (const no of order) assert.ok(events.findIndex((e) => e.type === 'announce' && e.no === no) < events.findIndex((e) => e.type === 'enter' && e.no === no));
    assert.equal(events.at(-1).type, 'done');
    assert.ok(run.t < TT12.minutes * 60, `${run.t} s`);
  });
}

test('an exercise is announced 16 m before its start line, measured from the front axle', sim, () => {
  const announce = runs.manual.events.find((e) => e.type === 'announce' && e.no === 5);
  const [x1, y1, x2, y2] = SIM.course.exercises[4].lines.start;
  const away = Math.hypot(announce.run.front[0] - (x1 + x2) / 2, announce.run.front[1] - (y1 + y2) / 2);
  assert.ok(away < SIM.course.autopilot.announce && away > SIM.course.autopilot.announce - 0.5, `${away}`);
});

test('the gearbox picks the steps and the controls: clutch and gears 1, 2 for manual; P, D and no gear change for automatic', sim, () => {
  const manual = buildPlan(SIM.course, 'manual', TT12);
  const automatic = buildPlan(SIM.course, 'automatic', TT12);
  assert.equal(manual.steps.length, automatic.steps.length + 1);
  assert.equal(manual.steps[2].text, 'Đạp hết côn, vào số 1');
  assert.equal(automatic.steps[2].text, 'Đạp phanh, chuyển cần số sang D');
  assert.equal(startRun(manual).gear, 'N');
  assert.equal(startRun(automatic).gear, 'P');
  assert.ok(manual.steps.some((s) => s.set?.gear === '2'));
  assert.ok(!automatic.steps.some((s) => s.set?.gear === '2' || s.set?.clutch));
  assert.ok(automatic.steps.every((s) => !s.text.includes('côn')));
  assert.ok(manual.steps.every((s) => !s.text.includes('{')));
  assert.match(buildPlan(SIM.course, 'manual', TT108).steps.find((s) => s.mark?.[0] === 143.5).text, /dưới 100 cm/);
});

test('every wheel stays off the limit lines and the air tubes along the whole path', sim, () => {
  const road = createRoad(SIM.course);
  for (const pose of buildPath(SIM.course).poses) {
    const gaps = wheelGaps(SIM.course, road, pose);
    for (const side of ['left', 'right']) assert.ok(gaps[side] === null || gaps[side] > 0, `${side} ${gaps[side]} at ${pose.x}, ${pose.y}`);
    assert.ok(tubeGap(SIM.course, pose) > 0, `tube at ${pose.x}, ${pose.y}`);
  }
});

const stopLines = SIM ? SIM.course.exercises.flatMap((e) => (e.lines.stop ?? []).map((line) => ({ no: e.no, line }))) : [];
for (const { no, line } of stopLines) {
  test(`exercise ${no}: the car stops with its nose under 50 cm before the stop line at ${line}`, sim, () => {
    const plan = buildPlan(SIM.course, 'manual', TT12);
    const fronts = plan.steps.filter((s) => s.stop).map((s) => ({ front: corners(SIM.course.car, plan.path.poses[s.to]).front, pose: plan.path.poses[s.to] }));
    const [x1, y1, x2, y2] = line;
    const gap = ({ front, pose }) => ((x1 + x2) / 2 - front[0]) * Math.cos(pose.h) + ((y1 + y2) / 2 - front[1]) * Math.sin(pose.h) - 0.1;
    const stop = fronts.find((f) => crossedLine([f.front[0] - 5 * Math.cos(f.pose.h), f.front[1] - 5 * Math.sin(f.pose.h)], [f.front[0] + 5 * Math.cos(f.pose.h), f.front[1] + 5 * Math.sin(f.pose.h)], line));
    assert.ok(stop, 'no stop step in front of this line');
    assert.ok(gap(stop) > 0 && gap(stop) <= TT12.stopTolerance.default / 1000, `${gap(stop)} m`);
  });
}

for (const no of [7, 8]) {
  test(`exercise ${no}: the car parks wholly inside the exam bay, parallel, rear axle past the yellow line`, sim, () => {
    const exercise = SIM.course.exercises.find((e) => e.no === no);
    const bay = exercise.bays[exercise.examBay];
    const [px1, py1, px2, py2] = exercise.lines.park[exercise.examBay];
    const plan = buildPlan(SIM.course, 'manual', TT12);
    const parked = plan.steps.filter((s) => s.stop).map((s) => plan.path.poses[s.to]).find((pose) => corners(SIM.course.car, pose).box.every((p) => inRect(p, bay)));
    assert.ok(parked, 'never inside the exam bay');
    const long = bay[2] - bay[0] > bay[3] - bay[1] ? 0 : Math.PI / 2;
    assert.ok(Math.abs(Math.sin(parked.h - long)) < Math.sin((4 * Math.PI) / 180));
    const side = ([x, y]) => Math.sign((px2 - px1) * (y - py1) - (py2 - py1) * (x - px1));
    assert.equal(side(corners(SIM.course.car, parked).rearAxle), -side([(bay[0] + bay[2]) / 2, (bay[1] + bay[3]) / 2]));
  });
}

for (const rule of SIM ? [TT12, TT108] : []) {
  test(`guide cards exist for all 11 exercises under ${rule.id}`, sim, () => {
    for (const no of SIM.course.order) {
      const card = guideCard(SIM.course, rule, no);
      assert.equal(card.steps.length, 3);
      assert.ok(card.steps.every((line) => line && !line.includes('{')));
      assert.ok(card.faults.length >= 2 && card.faults.length <= 3);
      assert.equal(card.name, rule.exercises[no - 1].name);
    }
  });
}

test('the guide card fills the rule numbers and the time limit', sim, () => {
  assert.match(guideCard(SIM.course, TT12, 5).steps[0], /không quá 50 cm/);
  assert.match(guideCard(SIM.course, TT108, 5).steps[0], /không quá 100 cm/);
  assert.match(guideCard(SIM.course, TT108, 2).steps[1], /không quá 50 cm/);
  assert.equal(guideCard(SIM.course, TT12, 5).limit, '20 giây');
  assert.equal(guideCard(SIM.course, TT12, 7).limit, '2 phút');
  assert.equal(guideCard(SIM.course, TT12, 2).limit, null);
  assert.deepEqual(guideCard(SIM.course, TT108, 5).faults.map((f) => f.id), ['redLight', 'amberLight', 'stopOver']);
});

test('an act step waits for the examiner voice, at most 8 s past its time', sim, () => {
  const plan = buildPlan(SIM.course, 'manual', TT12);
  let run = startRun(plan);
  for (let i = 0; i < 40; i += 1) run = advance(plan, run, 0.05, { voiceBusy: true }).run;
  assert.equal(run.step, 0);
  for (let i = 0; i < 160; i += 1) run = advance(plan, run, 0.05, { voiceBusy: true }).run;
  assert.equal(run.step, 1);
  assert.equal(run.belt, true);
});

test('a finished run does not move', sim, () => {
  const plan = buildPlan(SIM.course, 'manual', TT12);
  const { run } = runs.manual;
  assert.deepEqual(advance(plan, run, 1), { run, events: [] });
});

test('a reverse stretch of route faces the car against its travel', () => {
  const course = {
    route: 'M0 0 H100',
    car: { wheelbase: 2.6, steerMax: 0.6 },
    autopilot: { fillet: 4, trajectories: {}, segments: [{ dir: 1, pieces: [{ route: [[0, 0], [50, 0]] }] }, { dir: -1, pieces: [{ line: [[50, 0], [40, 0]] }] }] },
  };
  const { poses, marks } = buildPath(course);
  assert.deepEqual(marks, [0, 251]);
  assert.ok(Math.abs(Math.cos(poses[260].h) - 1) < 1e-9);
  assert.equal(poses[260].dir, -1);
  assert.deepEqual(poseAt({ poses }, 1.5), { x: 0.30000000000000004, y: 0, h: 0, dir: 1, steer: 0 });
});

for (const [steer, text] of [[0, 'Thẳng'], [-0.1, 'Trái ¼ vòng'], [0.2, 'Phải ½ vòng'], [-0.4, 'Trái 1 vòng'], [0.5, 'Phải 1¼ vòng'], [0.6, 'Phải 1½ vòng']]) {
  test(`turnsText ${steer} is ${text}`, () => assert.equal(turnsText(CAR, steer), text));
}

test('wheelDeg, limitText and fillRule', () => {
  assert.equal(wheelDeg(CAR, -0.3), -270);
  assert.equal(limitText(30), '30 giây');
  assert.equal(limitText(120), '2 phút');
  const rule = { speedLimit: 24, stopTolerance: { default: 500, crossroads: 1000 } };
  assert.equal(fillRule('{tol} {tol:crossroads} {tol:slope} {speed}', rule), '50 100 50 24');
});
