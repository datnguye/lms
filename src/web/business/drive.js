/** Thi sa hình tự động as the page plays it: the run at ×1 or ×2, the examiner's last line, the guide card's exercise, the line shown on the course, the clocks. The page plays the cues. */
import { advance, startRun } from './autopilot.js';

const MAX_TICK = 0.05;
const TOAST_SECONDS = 4;
/** Còi hú lasts this many real seconds, at ×1 and at ×2. */
export const SIREN_SECONDS = 5;

/** Seconds since the last frame, clamped to [0, 0.05] so a stalled or reordered frame never jumps the car. */
export const tickSeconds = (ms) => Math.max(0, Math.min(MAX_TICK, ms / 1000));

export function startDrive(plan) {
  return { run: startRun(plan), speed: 1, step: null, heard: null, guide: plan.course.order[0], toast: null, toastUntil: 0, enteredAt: null, hold: false, sirenLeft: 0 };
}

const exerciseAt = (plan, run) => plan.course.exercises.find((e) => e.no === plan.course.order[run.at]);

function soundText(plan, run, step, hazardEnded) {
  if (step.sound === 'tut') {
    if (hazardEnded) return 'Tút · Tắt đèn khẩn cấp rồi đi tiếp';
    const exercise = exerciseAt(plan, run);
    return `Tút · Bài ${exercise.no} · ${exercise.bays ? 'Đã ghép xe vào nơi đỗ' : step.green ? 'Đã dừng, chờ đèn xanh' : 'Đã dừng, đi tiếp được'}`;
  }
  if (step.sound === 'chime') return run.at === 0 ? 'Tính tong · Đã qua 5 m, tắt xi nhan' : 'Tính tong · Bắt đầu tăng số, tăng tốc độ';
  return null;
}

/**
 * One frame of `dt` real seconds at the drive's speed. `lines` maps a voice clip id to its words.
 * Cues for the page: `{ live }` to read out (the step, every line heard and every sound's words, once per frame), `{ say }` a voice clip id, `{ play }` chime, tút or siren.
 * While the siren sounds (`sirenLeft`, real seconds) an act step waits for it, so the tút and the end of the hazard come after it.
 * The exercise clock starts on entering an exercise, or at a step with `clock: "start"`; a step with `clock: "stop"` stops it, and an exercise entered during that step waits for a `start` step.
 */
export function playDrive(plan, state, dt, { voiceBusy, lines }) {
  const before = state.run;
  const sirenLeft = Math.max(0, state.sirenLeft - dt);
  const { run, events } = advance(plan, before, dt * state.speed, { voiceBusy, sirenOn: sirenLeft > 0 });
  const next = { ...state, run, sirenLeft };
  const cues = [];
  const live = [];
  const read = (text) => {
    if (!live.includes(text)) live.push(text);
  };
  const toast = (text) => {
    read(text);
    Object.assign(next, { toast: text, toastUntil: run.t + TOAST_SECONDS * state.speed });
  };
  const hear = (id) => {
    cues.push({ say: id });
    next.heard = lines[id] ?? null;
    if (next.heard) read(next.heard);
  };
  for (const event of events) {
    if (event.type === 'step') {
      const { step } = event;
      next.step = event.index;
      next.hold = step.clock === 'stop';
      if (step.clock) next.enteredAt = step.clock === 'start' ? run.t : null;
      read(step.text);
      if (step.say) hear(step.say);
      if (step.sound) {
        cues.push({ play: step.sound });
        if (step.sound === 'siren') next.sirenLeft = SIREN_SECONDS;
        const text = soundText(plan, run, step, before.hazard && !run.hazard);
        if (text) toast(text);
      }
    } else if (event.type === 'announce') {
      hear(`next-${event.no}`);
      next.guide = event.no;
      if (next.heard) toast(next.heard);
    } else if (event.type === 'enter') {
      if (!next.hold) next.enteredAt = run.t;
      if (event.yellow) {
        cues.push({ play: 'chime' });
        toast(`Tính tong · Bánh trước qua vạch vàng: vào bài ${event.no}`);
      }
    } else read(`✓ Xe đã thi trọn ${plan.course.order.length} bài.`);
  }
  if (live.length) cues.unshift({ live: live.join(' · ') });
  if (next.toast && run.t >= next.toastUntil) next.toast = null;
  return { state: next, cues };
}

/** The exercise the car is in, the seconds left of the exam, and of that exercise while its clock runs when it has a time limit (else null). */
export function driveClock(plan, rule, { run, enteredAt }) {
  const no = plan.course.order[run.at];
  const { limitSeconds } = rule.exercises.find((e) => e.no === no);
  return {
    no,
    left: Math.max(0, Math.ceil(rule.minutes * 60 - run.t)),
    exerciseLeft: limitSeconds && enteredAt !== null ? Math.max(0, Math.ceil(limitSeconds - (run.t - enteredAt))) : null,
  };
}
