import { questionOf } from './exam.js';

/** Answers in a row that make a missed question count as learned. */
export const MASTERY_STREAK = 2;

/** Every answer the learner gave, oldest first: each question of each saved exam, then the drill answers. */
function answers(module, attempts, drills) {
  const fromExams = attempts
    .flatMap((entry) => entry.exam.ids.map((id) => ({ id, chosen: entry.exam.answers[id] ?? null, at: entry.at })));
  return [...fromExams, ...drills.filter((d) => questionOf(module, d.id))].sort((a, b) => a.at - b.at);
}

/** The learner's weak questions, answer count (`seen`) and last answer time (`lastAt`) by question id, the ids ever answered right (`learned`) and miss rate by chapter, from valid saved exams (`{ at, exam }`) and drill answers (`{ id, chosen, at }`). */
export function weakReport(module, attempts, drills, streak = MASTERY_STREAK) {
  const byQuestion = new Map();
  const chapters = module.chapters.map((c) => ({ id: c.id, name: c.name, short: c.short, seen: 0, wrong: 0 }));
  const critical = { seen: 0, wrong: 0 };
  for (const { id, chosen, at } of answers(module, attempts, drills)) {
    const question = questionOf(module, id);
    const right = chosen === question.answer;
    const row = byQuestion.get(id) ?? { question, learned: false, seen: 0, wrong: 0, lastChosen: null, lastWrongAt: 0, recent: [] };
    Object.assign(row, { seen: row.seen + 1, lastAt: at, learned: row.learned || right });
    row.recent = [...row.recent, right].slice(-streak);
    if (!right) Object.assign(row, { wrong: row.wrong + 1, lastChosen: chosen, lastWrongAt: at });
    byQuestion.set(id, row);
    for (const tally of [chapters.find((c) => c.id === question.chapter), question.critical ? critical : null].filter(Boolean)) {
      tally.seen += 1;
      tally.wrong += right ? 0 : 1;
    }
  }
  const missed = [...byQuestion.values()].filter((row) => row.wrong)
    .map(({ recent, ...row }) => ({ ...row, mastered: recent.length === streak && recent.every(Boolean) }));
  const questions = missed.filter((row) => !row.mastered)
    .sort((a, b) => b.wrong - a.wrong || b.wrong / b.seen - a.wrong / a.seen || b.lastWrongAt - a.lastWrongAt || a.question.id - b.question.id);
  const rows = [...byQuestion];
  const seen = new Map(rows.map(([id, row]) => [id, row.seen]));
  const lastAt = new Map(rows.map(([id, row]) => [id, row.lastAt]));
  const learned = new Set(rows.filter(([, row]) => row.learned).map(([id]) => id));
  return { questions, missed, seen, lastAt, learned, chapters, critical, mastered: missed.length - questions.length };
}

/** Đã làm: of `questions`, how many were answered at least once (a blank in an exam counts) and how many were ever answered right; `report` comes from `weakReport()`. */
export function coverage(questions, { seen, learned }) {
  return { total: questions.length, seen: questions.filter((q) => seen.has(q.id)).length, right: questions.filter((q) => learned.has(q.id)).length };
}
