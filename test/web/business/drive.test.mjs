import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPlan } from '../../../src/web/business/autopilot.js';
import { SIREN_SECONDS, driveClock, playDrive, startDrive, tickSeconds } from '../../../src/web/business/drive.js';
import { fixtureSimModule, realSimModule } from '../../helpers.mjs';

const SIM = realSimModule();
const sim = { skip: !SIM };
const [TT12] = SIM?.simulator.rules ?? [];
const LINES = { start: 'Bắt đầu thi.', 'next-2': 'Bài thi tiếp theo, bài thi dừng xe nhường đường cho người đi bộ.' };

/** Play a whole drive in 50 ms frames, keeping every cue and every state. */
function playAll(gearbox, speed = 1, module = SIM, lines = LINES) {
  const plan = buildPlan(module.course, gearbox, module.simulator.rules[0]);
  let state = { ...startDrive(plan), speed };
  const cues = [];
  const states = [];
  for (let frame = 0; !state.run.done && frame < 30000; frame += 1) {
    const out = playDrive(plan, state, 0.05, { voiceBusy: false, lines });
    state = out.state;
    cues.push(...out.cues);
    states.push(state);
  }
  return { plan, state, cues, states };
}

const manual = SIM ? playAll('manual') : null;
const FX = fixtureSimModule();
const [FX12] = FX.simulator.rules;
const fx = playAll('manual', 1, FX);
const toastsOf = ({ states }) => [...new Set(states.map((s) => s.toast).filter(Boolean))];
const shownFor = (states, text) => {
  const shown = states.filter((s) => s.toast === text);
  return shown.at(-1).run.t - shown[0].run.t;
};

test('fixture: one live line per frame carries the step, the line heard and the words of every sound', () => {
  const live = fx.cues.filter((c) => c.live).map((c) => c.live);
  assert.ok(live.includes('Chờ lệnh · Bắt đầu thi.'), live.join('\n'));
  assert.ok(live.includes('Nghe tút · Tút · Bài 2 · Đã dừng, đi tiếp được'));
  assert.ok(live.includes('Tính tong · Bánh trước qua vạch vàng: vào bài 2'));
  assert.equal(live.at(-1), '✓ Xe đã thi trọn 11 bài.');
  assert.ok(fx.cues.some((c) => c.say === 'next-2') && fx.cues.some((c) => c.play === 'siren'));
});

test('fixture: every sound has its words on the course, a tút at the lights says to wait for green', () => {
  for (const text of ['Tính tong · Đã qua 5 m, tắt xi nhan', 'Tút · Bài 2 · Đã dừng, đi tiếp được', 'Tút · Bài 5 · Đã dừng, chờ đèn xanh', 'Tút · Bài 7 · Đã ghép xe vào nơi đỗ', 'Tút · Tắt đèn khẩn cấp rồi đi tiếp', 'Tính tong · Bắt đầu tăng số, tăng tốc độ', LINES['next-2']]) {
    assert.ok(toastsOf(fx).includes(text), text);
  }
  assert.ok(!toastsOf(fx).some((text) => text.startsWith('Bài thi tiếp theo') && text !== LINES['next-2']));
  assert.equal(fx.states.find((s) => s.guide === 3).heard, null);
});

test('fixture: a line on the course stays 4 real seconds, at ×1 and at ×2', () => {
  const text = 'Tút · Tắt đèn khẩn cấp rồi đi tiếp';
  assert.ok(Math.abs(shownFor(fx.states, text) - 4) < 0.1);
  assert.ok(Math.abs(shownFor(playAll('manual', 2, FX).states, text) - 8) < 0.2);
});

test('fixture: the exercise clock runs from entering or from a start step, stops at a stop step, and never runs out', () => {
  const { plan, states } = fx;
  const clock = (s) => driveClock(plan, FX12, s);
  const at = (text) => states.find((s) => plan.steps[s.step]?.text === text);
  assert.equal(clock(states[0]).exerciseLeft, null);
  assert.equal(clock(at('Chờ lệnh')).exerciseLeft, 20);
  assert.equal(clock(at('Qua vạch 5 m')).exerciseLeft, null);
  const slope = states.filter((s) => plan.steps[s.step]?.text === 'Dừng trên dốc' && clock(s).no === 3);
  assert.ok(slope.length && slope.every((s) => clock(s).exerciseLeft === null));
  assert.equal(clock(at('Kéo phanh tay')).exerciseLeft, 30);
  assert.ok(states.every((s) => clock(s).exerciseLeft !== 0));
});

const QUICK_STOP = structuredClone(FX);
QUICK_STOP.course.autopilot.steps.find((step) => step.sound === 'siren').to.frac = 0.01;

for (const speed of [1, 2]) {
  test(`fixture ×${speed}: the hazard ends (tút, lights off, toast, drive off) only after the 5 s siren, however quick the stop`, () => {
    const { states } = playAll('manual', speed, QUICK_STOP);
    const sirenAt = states.findIndex((s) => s.sirenLeft === SIREN_SECONDS);
    const offAt = states.findIndex((s, i) => i > sirenAt && !s.run.hazard);
    assert.ok(sirenAt >= 0 && states[sirenAt].run.hazard);
    assert.ok((offAt - sirenAt) * 0.05 >= SIREN_SECONDS - 1e-9, `${(offAt - sirenAt) * 0.05} s`);
    assert.equal(states[offAt].toast, 'Tút · Tắt đèn khẩn cấp rồi đi tiếp');
    assert.equal(states[offAt].sirenLeft, 0);
  });
}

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
  const live = cues.filter((c) => c.live).map((c) => c.live);
  assert.ok(plan.steps.every((step) => live.some((text) => text.startsWith(step.text))));
  assert.equal(live.at(-1), '✓ Xe đã thi trọn 11 bài.');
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

for (const gearbox of ['manual', 'automatic']) {
  test(`${gearbox}: no exercise clock runs out during the drive, bài 3 counts from the slope stop and bài 5 from green`, sim, () => {
    const { plan, states } = gearbox === 'manual' ? manual : playAll(gearbox);
    const clocks = states.map((s) => ({ ...driveClock(plan, TT12, s), step: plan.steps[s.step]?.text ?? '' }));
    assert.ok(clocks.every((c) => c.exerciseLeft !== 0));
    assert.equal(clocks.find((c) => c.no === 3 && c.exerciseLeft !== null).step, 'Kéo phanh tay giữ xe trên dốc, nghe tút');
    assert.match(clocks.find((c) => c.no === 5 && c.exerciseLeft !== null).step, /^Đèn xanh/);
  });
}

test('a tút follows the stops of bài 2, 3, 5, 9, the parking of bài 7, 8, and the end of the hazard', sim, () => {
  const tut = [...new Set(manual.states.map((s) => s.toast).filter((text) => text?.startsWith('Tút')))];
  assert.deepEqual(tut, ['Tút · Bài 2 · Đã dừng, đi tiếp được', 'Tút · Bài 3 · Đã dừng, đi tiếp được', 'Tút · Bài 5 · Đã dừng, chờ đèn xanh', 'Tút · Tắt đèn khẩn cấp rồi đi tiếp', 'Tút · Bài 7 · Đã ghép xe vào nơi đỗ', 'Tút · Bài 8 · Đã ghép xe vào nơi đỗ', 'Tút · Bài 9 · Đã dừng, đi tiếp được']);
});
