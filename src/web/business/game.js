import { byNeed } from './exam.js';

/** Chạy Bằng Lái rules as pure functions: question order, lanes, reading time, level, score, streak, helmets, the end of a run. Time comes in as seconds from the page; every call returns a new run. */

export const LIVES = 3;
export const MAX_LEVEL = 10;
const ROAD_LANES = 3;
const RESULT_SECONDS = 1.5;
const EARLY_BONUS = 50;
const POINTS = 100;
const ANSWERS_PER_LEVEL = 5;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** Thời gian đọc: 2 s plus a second per 24 characters of the text and every option, 1.5 s more with an image, within 4–25 s, shortened by level down to 60%. */
export function readSeconds(question, level) {
  const length = question.text.length + question.options.join('').length;
  const base = clamp(2 + length / 24 + (question.image ? 1.5 : 0), 4, 25);
  return base * Math.max(0.6, 1 - 0.05 * (level - 1));
}

/** Mức: one more every 5 answers in the run, up to 10. */
export const levelOf = (answered) => Math.min(MAX_LEVEL, 1 + Math.floor(answered / ANSWERS_PER_LEVEL));

/** Seconds on the open road between two questions. */
export const cruiseSeconds = (level) => Math.max(1.5, 3 - 0.15 * (level - 1));

/** The Chuỗi đúng multiplier: ×2 from 3 right in a row, ×3 from 6. */
export const multiplier = (streak) => (streak >= 6 ? 3 : streak >= 3 ? 2 : 1);

/** Road speed against level 1; the page multiplies by 0.4 while reading and 0.6 under reduced motion. */
export const scrollFactor = (level) => 1 + 0.1 * (level - 1);

const readTime = (question, level, untimed) => (untimed ? Infinity : readSeconds(question, level));

/** A new run over every question, weak ones first, then the least answered; `report` from `weakReport()`, `criticalFails` from the rule set being practised. */
export function startRun({ questions, report, criticalFails, untimed, random }) {
  const order = byNeed(questions, report, random);
  const empty = !order.length;
  return {
    order, index: 0, phase: empty ? 'over' : 'cruise', clock: cruiseSeconds(1), read: empty ? 0 : readTime(order[0], 1, untimed), lane: 1, lanes: ROAD_LANES, level: 1, lives: LIVES,
    score: 0, streak: 0, bestStreak: 0, answered: 0, right: 0, missed: [], last: null, end: empty ? 'done' : null, untimed, criticalFails,
  };
}

export function steer(run, delta) {
  return run.end ? run : { ...run, lane: clamp(run.lane + delta, 0, run.lanes - 1) };
}

function answer(run, bonus) {
  const question = run.order[run.index];
  const chosen = run.lane + 1;
  const right = chosen === question.answer;
  const critical = Boolean(run.criticalFails && question.critical);
  const streak = right ? run.streak + 1 : 0;
  const points = right ? POINTS * multiplier(streak) + bonus : 0;
  const lives = right ? run.lives : run.lives - 1;
  const answered = run.answered + 1;
  const end = (!right && critical && 'critical') || (!lives && 'lives') || (run.index + 1 === run.order.length && 'done') || null;
  return {
    ...run, phase: end ? 'over' : 'result', clock: RESULT_SECONDS, level: levelOf(answered), lives, score: run.score + points, streak, bestStreak: Math.max(run.bestStreak, streak),
    answered, right: run.right + Number(right), missed: right ? run.missed : [...run.missed, { id: question.id, chosen }], last: { id: question.id, chosen, right, points, critical }, end,
  };
}

/** Đi ngay: cross the gate now in the current lane; the early bonus is the share of reading time left, none when untimed. */
export function go(run) {
  if (run.phase !== 'read') return run;
  return answer(run, run.untimed ? 0 : Math.round(EARLY_BONUS * run.clock / run.read));
}

/** Pick option `option` (1-based) on the board: move to its lane and go. */
export function choose(run, option) {
  if (run.phase !== 'read' || !Number.isInteger(option) || option < 1 || option > run.lanes) return run;
  return go({ ...run, lane: option - 1 });
}

function nextPhase(run) {
  if (run.phase === 'cruise') {
    const lanes = run.order[run.index].options.length;
    return { ...run, phase: 'read', clock: run.read, lanes, lane: Math.min(run.lane, lanes - 1) };
  }
  if (run.phase === 'read') return answer(run, 0);
  const index = run.index + 1;
  return { ...run, phase: 'cruise', index, clock: cruiseSeconds(run.level), read: readTime(run.order[index], run.level, run.untimed), lanes: ROAD_LANES, lane: Math.min(run.lane, ROAD_LANES - 1) };
}

/** Let `seconds` pass: at most one phase change per call (a frame is far shorter than any phase), so `answered` rises by one at most. */
export function tick(run, seconds) {
  if (run.end || !(seconds >= 0)) return run;
  return seconds < run.clock ? { ...run, clock: run.clock - seconds } : nextPhase(run);
}

/** Dừng chạy. */
export function stopRun(run) {
  return run.end ? run : { ...run, phase: 'over', end: 'stopped' };
}
