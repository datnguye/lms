import { timeTaken } from './exam.js';

/** Mức sẵn sàng: the page's own bar, not an exam rule: 4 of the last 5 attempts passed and 90% of the bank met. */
export const READY = { recent: 5, passes: 4, coverage: 90 };
const SERIES = 20;
const TIMED = 10;

const under = (history, rule) => history.filter((h) => h.rule === rule.id);

/** Whether the learner looks ready for the theory exam under `rule`: each check, all of them met over five attempts, and the first one missing. */
export function readiness({ history, rule, cover }) {
  const last = under(history, rule).slice(0, READY.recent);
  const passes = last.filter((h) => h.passed).length;
  const percent = Math.floor((cover.seen * 100) / cover.total);
  const checks = [
    { id: 'passes', ok: passes >= READY.passes, passes, total: last.length },
    { id: 'coverage', ok: percent >= READY.coverage, percent },
    ...(rule.criticalFails ? [{ id: 'critical', ok: last.length > 0 && !last.some((h) => h.failReason === 'critical'), misses: last.filter((h) => h.failReason === 'critical').length, total: last.length }] : []),
  ];
  const enough = last.length >= READY.recent;
  return { ready: enough && checks.every((c) => c.ok), enough, next: checks.find((c) => !c.ok)?.id ?? null, checks };
}

/** Đề đã thi: every attempt under `rule` and how many passed. */
export function attemptsTaken(history, rule) {
  const all = under(history, rule);
  return { total: all.length, passes: all.filter((h) => h.passed).length };
}

/** Điểm trung bình: right answers on average over the last five attempts under `rule`, to one decimal; null before any. */
export function averageScore(history, rule) {
  const last = under(history, rule).slice(0, READY.recent);
  if (!last.length) return null;
  return { average: Math.round((last.reduce((sum, h) => sum + h.correct, 0) * 10) / last.length) / 10, total: last[0].total, count: last.length };
}

/** Điểm các lần thi: up to 20 attempts under `rule`, oldest first, each with why it failed. */
export function scoreSeries(history, rule) {
  return under(history, rule).slice(0, SERIES).reverse().map(({ at, correct, total, passed, failReason }) => ({ at, correct, total, passed, failReason }));
}

/** Theo chương: right answers per chapter and for the critical questions, weakest first; chapters never answered last. */
export function chapterAccuracy({ chapters, critical }) {
  const rows = [...chapters.map(({ id, short, name, seen, wrong }) => ({ id, short, name, seen, right: seen - wrong })), { id: 'critical', short: 'Câu điểm liệt', name: 'Câu điểm liệt', seen: critical.seen, right: critical.seen - critical.wrong }]
    .map((row) => ({ ...row, percent: row.seen ? Math.round((row.right * 100) / row.seen) : null }));
  return [...rows.filter((r) => r.seen).sort((a, b) => a.right / a.seen - b.right / b.seen), ...rows.filter((r) => !r.seen)];
}

/** Thời gian làm bài: average, fastest and slowest of up to 10 attempts under `rule`, in seconds; null before any. */
export function timeSummary(history, rule) {
  const times = under(history, rule).slice(0, TIMED).map((h) => timeTaken(rule, h.startedAt, h.at));
  if (!times.length) return null;
  return { average: Math.round(times.reduce((a, b) => a + b, 0) / times.length), fastest: Math.min(...times), slowest: Math.max(...times), count: times.length };
}
