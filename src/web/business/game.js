import { isTable } from './catalog.js';
import { byNeed } from './exam.js';
import { cleanDaily } from './game-daily.js';
import { readMaps } from './game-maps.js';
import { itemOf, KINDS } from './game-unlocks.js';
import { readSigns } from './sign-match.js';

/** Chạy Bằng Lái rules as pure functions: question order, lanes, reading time, level, score, streak, helmets, the end of a run. Time comes in as seconds from the page; every call returns a new run. */

export const LIVES = 3;
export const MAX_LEVEL = 10;
const ROAD_LANES = 3;
const RESULT_SECONDS = { right: 1.5, wrong: 3.5 };
const EARLY_BONUS = 50;
const POINTS = 100;
const ANSWERS_PER_LEVEL = 5;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** Thời gian đọc: a second per 15 characters of the text and every option, 1.5 s more with an image, within 5–40 s, shortened 3% a level down to 85%. */
export function readSeconds(question, level) {
  const length = question.text.length + question.options.join('').length;
  const base = clamp(length / 15 + (question.image ? 1.5 : 0), 5, 40);
  return base * Math.max(0.85, 1 - 0.03 * (level - 1));
}

/** Mức: one more every 5 answers in the run, up to 10. */
export const levelOf = (answered) => Math.min(MAX_LEVEL, 1 + Math.floor(answered / ANSWERS_PER_LEVEL));

/** Seconds on the open road between two questions. */
export const cruiseSeconds = (level) => Math.max(1.5, 3 - (level - 1) / 6);

/** The Chuỗi đúng multiplier: ×2 from 3 right in a row, ×3 from 6. */
export const multiplier = (streak) => (streak >= 6 ? 3 : streak >= 3 ? 2 : 1);

/** Road speed against level 1, ×1.6 at level 10; the page multiplies by 0.4 while reading and 0.6 under reduced motion. */
export const scrollFactor = (level) => 1 + (level - 1) / 15;

const readTime = (question, level, untimed) => (untimed ? Infinity : readSeconds(question, level));

/** A new run over every question, weak ones first, then the least answered, or over a fixed `order` (Thử thách hằng ngày); `report` from `weakReport()`, `criticalFails` from the rule set being practised. */
export function startRun({ questions, order: fixed, report, criticalFails, untimed, random }) {
  const order = fixed ?? byNeed(questions, report, random);
  const empty = !order.length;
  return {
    order, index: 0, phase: empty ? 'over' : 'cruise', clock: cruiseSeconds(1), read: empty ? 0 : readTime(order[0], 1, untimed), lane: 1, picked: null, lanes: ROAD_LANES, level: 1, lives: LIVES,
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
    ...run, phase: end ? 'over' : 'result', clock: RESULT_SECONDS[right ? 'right' : 'wrong'], level: levelOf(answered), lives, score: run.score + points, streak, bestStreak: Math.max(run.bestStreak, streak),
    answered, right: run.right + Number(right), missed: right ? run.missed : [...run.missed, { id: question.id, chosen }], last: { id: question.id, chosen, right, points, critical }, end,
  };
}

/** Đi ngay: cross the gate now in the current lane; the early bonus is the share of reading time left, none when untimed. */
export function go(run) {
  if (run.phase !== 'read') return run;
  return answer(run, run.untimed ? 0 : Math.round(EARLY_BONUS * run.clock / run.read));
}

/** Pick option `option` (1-based) on the board: the first pick steers to its lane, even the lane the bike is in; picking it again while still in that lane is Đi ngay. */
export function choose(run, option) {
  if (run.phase !== 'read' || !Number.isInteger(option) || option < 1 || option > run.lanes) return run;
  return run.picked === option && run.lane === option - 1 ? go(run) : { ...run, lane: option - 1, picked: option };
}

function nextPhase(run) {
  if (run.phase === 'cruise') {
    const lanes = run.order[run.index].options.length;
    return { ...run, phase: 'read', clock: run.read, lanes, lane: Math.min(run.lane, lanes - 1), picked: null };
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

const whole = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
const RIDE_TOP = 100;

/** Gara's saved choice: a string per kind, and `seen`, the item ids already shown; `selection()` decides what is usable. */
function readUnlocks(value) {
  const kinds = KINDS.filter((kind) => typeof value[kind] === 'string').map((kind) => [kind, value[kind]]);
  const seen = Array.isArray(value.seen) ? [...new Set(value.seen.filter((id) => itemOf(id)))] : [];
  return { ...Object.fromEntries(kinds), seen };
}

/**
 * Lưu trò chơi (`lms:<id>:game`): each mode's sub-key cleaned on its own, a broken one back to its default and the rest kept:
 * `best`, `right`, `muted`, `untimed`, `maps` always; `daily`, `signs`, `ride` (`{ best }` out of 100) and `unlocks` only when valid.
 */
export function readGame(value) {
  const ok = isTable(value) ? value : {};
  const daily = cleanDaily(ok.daily);
  const signs = readSigns(ok.signs);
  const ride = isTable(ok.ride) && Number.isFinite(ok.ride.best) && ok.ride.best >= 0 && ok.ride.best <= RIDE_TOP ? { best: ok.ride.best } : null;
  return {
    best: whole(ok.best), right: whole(ok.right), muted: ok.muted === true, untimed: ok.untimed === true, maps: readMaps(ok.maps),
    ...(daily && { daily }), ...(signs && { signs }), ...(ride && { ride }), ...(isTable(ok.unlocks) && { unlocks: readUnlocks(ok.unlocks) }),
  };
}
