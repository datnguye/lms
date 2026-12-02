import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPlan } from '../../../src/web/business/autopilot.js';
import { driveClock, playDrive, startDrive, tickSeconds } from '../../../src/web/business/drive.js';
import { realSimModule } from '../../helpers.mjs';

const SIM = realSimModule();
const sim = { skip: !SIM };
const [TT12] = SIM?.simulator.rules ?? [];
const LINES = { start: 'Bắt đầu thi.', 'next-2': 'Bài thi tiếp theo, bài thi dừng xe nhường đường cho người đi bộ.' };

/** Play a whole drive in 50 ms frames, keeping every cue and every state. */
function playAll(gearbox, speed = 1) {
  const plan = buildPlan(SIM.course, gearbox, TT12);
  let state = { ...startDrive(plan), speed };
  const cues = [];
  const states = [];
  for (let frame = 0; !state.run.done && frame < 30000; frame += 1) {
    const out = playDrive(plan, state, 0.05, { voiceBusy: false, lines: LINES });
    state = out.state;
    cues.push(...out.cues);
    states.push(state);
  }
  return { plan, state, cues, states };
}

const manual = SIM ? playAll('manual') : null;

for (const [ms, seconds] of [[16, 0.016], [-30, 0], [400, 0.05], [0, 0]]) {
  test(`tickSeconds(${ms}) is ${seconds}`, () => assert.equal(tickSeconds(ms), seconds));
}

test('a drive starts parked at exercise 1 at ×1 with nothing heard', sim, () => {
  const plan = buildPlan(SIM.course, 'manual', TT12);
  const state = startDrive(plan);
  assert.deepEqual([state.speed, state.step, state.heard, state.guide, state.toast], [1, null, null, 1, null]);
});

test('the drive reads every step, says the start and every exercise, and ends with the finish line', sim, () => {
  const { plan, cues, state } = manual;
  assert.ok(state.run.done);
  assert.equal(cues.filter((c) => c.live).length, plan.steps.length + 1);
  assert.equal(cues.at(-1).live, '✓ Xe đã thi trọn 11 bài.');
  assert.deepEqual(cues.filter((c) => c.say?.startsWith('next-')).map((c) => c.say), SIM.course.order.slice(1).map((no) => `next-${no}`));
  assert.deepEqual(cues.filter((c) => c.say && !c.say.startsWith('next-')).map((c) => c.say), ['start', 'pass']);
  assert.ok(cues.some((c) => c.play === 'siren'));
});

test('the guide card follows the announcement, and the examiner line is kept in words when known', sim, () => {
  const { states } = manual;
  const announced = states.find((s) => s.guide === 2);
  assert.equal(announced.heard, LINES['next-2']);
  assert.equal(announced.toast, LINES['next-2']);
  assert.equal(states.find((s) => s.guide === 3).heard, null);
  assert.equal(states.at(-1).guide, 11);
});

test('every sound has words on the course for 4 seconds', sim, () => {
  const toasts = [...new Set(manual.states.map((s) => s.toast).filter(Boolean))];
  for (const text of ['Tính tong · Đã qua 5 m, tắt xi nhan', 'Tút · Bài 2 · Đã dừng, đi tiếp được', 'Tút · Bài 7 · Đã ghép xe vào nơi đỗ', 'Tút · Tắt đèn khẩn cấp rồi đi tiếp', 'Tính tong · Bắt đầu tăng số, tăng tốc độ', 'Tính tong · Bánh trước qua vạch vàng: vào bài 2']) {
    assert.ok(toasts.includes(text), text);
  }
  const shown = manual.states.filter((s) => s.toast === 'Tút · Bài 2 · Đã dừng, đi tiếp được');
  assert.ok(Math.abs(shown.at(-1).run.t - shown[0].run.t - 4) < 0.1);
});

test('×2 plays the same drive in half the frames', sim, () => {
  const fast = playAll('manual', 2);
  assert.ok(fast.state.run.done);
  assert.ok(fast.states.length < manual.states.length * 0.6);
});

test('the clock counts the exam down and, inside an exercise with a limit, its own time from entering it', sim, () => {
  const { plan, states } = manual;
  assert.deepEqual(driveClock(plan, TT12, states[0]), { no: 1, left: TT12.minutes * 60, exerciseLeft: null });
  assert.equal(driveClock(plan, TT12, states.find((s) => s.enteredAt !== null)).exerciseLeft, 20);
  const inFour = states.find((s) => driveClock(plan, TT12, s).no === 4);
  assert.equal(driveClock(plan, TT12, inFour).exerciseLeft, 120);
  assert.equal(driveClock(plan, TT12, states.find((s) => driveClock(plan, TT12, s).no === 2)).exerciseLeft, null);
  assert.equal(driveClock(plan, TT12, { ...states.at(-1), run: { ...states.at(-1).run, t: 99999 } }).left, 0);
  assert.equal(driveClock(plan, TT12, { run: { ...inFour.run, t: inFour.run.t + 999 }, enteredAt: inFour.enteredAt }).exerciseLeft, 0);
});
