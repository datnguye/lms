import { isTable } from './catalog.js';
import { seeded, shuffle } from './random.js';

/** Thử thách hằng ngày as pure functions: the day's questions (the same for everyone on a module and local date), one scored attempt a day, the streak of days in a row. Dates are `YYYY-MM-DD` from `progress.today()`. */

export const DAILY_QUESTIONS = 20;

/** The chapters `rule` draws from, in its order; every chapter of the module when it has no published draw. */
function chaptersOf(module, rule) {
  const drawn = (rule.draw ?? []).flatMap((step) => (step.from === 'critical' ? [] : [step.chapter].flat()));
  return drawn.length ? [...new Set(drawn)] : module.chapters.map((c) => c.id);
}

/** Today's questions: a seeded shuffle of each chapter, taken in turn across the chapters until there are 20, then shuffled together. */
export function dailyQuestions(module, rule, date) {
  const random = seeded(`${module.id}:${date}`);
  const piles = chaptersOf(module, rule).map((id) => shuffle(module.questions.filter((q) => q.chapter === id), random));
  const picked = [];
  for (let round = 0; picked.length < DAILY_QUESTIONS && piles.some((pile) => pile.length > round); round += 1) {
    for (const pile of piles) if (round < pile.length && picked.length < DAILY_QUESTIONS) picked.push(pile[round]);
  }
  return shuffle(picked, random);
}

/** `date` moved by `days` calendar days. */
export function addDays(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const count = (n) => Number.isInteger(n) && n >= 0;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The saved `daily` sub-key as the page writes it, or null: the last scored day `{ date, score, right, answered }`, the `streak` on that day and the `longest` ever. */
export function cleanDaily(value) {
  if (!isTable(value) || typeof value.date !== 'string' || !DATE.test(value.date)) return null;
  const { date, score, right, answered, streak, longest } = value;
  if (![score, right, answered, streak, longest].every(count) || right > answered || streak < 1 || longest < streak) return null;
  return { date, score, right, answered, streak, longest };
}

/** Where the learner stands `today`: today's scored record or null, and the streak still alive (it ended when yesterday was missed). */
export function dailyStatus(saved, today) {
  const daily = cleanDaily(saved);
  const alive = daily && (daily.date === today || daily.date === addDays(today, -1));
  return { played: daily?.date === today ? daily : null, streak: alive ? daily.streak : 0, longest: daily?.longest ?? 0 };
}

/** The `daily` sub-key after a run ends `today`: the first run of the day is scored and grows the streak; a replay changes nothing. */
export function recordDaily(saved, today, { score, right, answered }) {
  const daily = cleanDaily(saved);
  if (daily?.date === today) return daily;
  const streak = daily?.date === addDays(today, -1) ? daily.streak + 1 : 1;
  return { date: today, score, right, answered, streak, longest: Math.max(streak, daily?.longest ?? 0) };
}

/** The `daily` sub-key after an answer of the day's scored `run`: the first answer records the day (and the streak), each later one moves its score. */
export function scoreDaily(saved, date, { score, right, answered }) {
  return { ...recordDaily(saved, date, { score, right, answered }), score, right, answered };
}

/** Khôi phục: the later scored day wins; the longest streak is the longer of the two. */
export function mergeDaily(current, incoming) {
  const [here, there] = [cleanDaily(current), cleanDaily(incoming)];
  if (!here || !there) return here ?? there;
  const later = there.date > here.date ? there : here;
  return { ...later, longest: Math.max(here.longest, there.longest) };
}
