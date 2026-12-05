/** Exam rules as pure functions: which rule set applies, drawing an exam, scoring it. Shared by the page and the tests. */

/** The rule set in force on `today` (YYYY-MM-DD): the latest one not after it, else the earliest. */
export function currentRuleSet(rules, today) {
  return rules.findLast((rule) => rule.effective <= today) ?? rules[0];
}

export function upcomingRuleSets(rules, today) {
  const current = currentRuleSet(rules, today);
  return rules.filter((rule) => rule.effective > today && rule !== current);
}

/** What a learner may practise: the rule set in force, plus upcoming ones whose draw is published. */
export function selectableRuleSets(rules, today) {
  return [currentRuleSet(rules, today), ...upcomingRuleSets(rules, today).filter((rule) => rule.draw)];
}

/** The module's question with this id; ids keep the bank's numbers, so a module with a `pool` has gaps. */
export const questionOf = (module, id) => module.questions.find((q) => q.id === id);

/** The questions one draw step picks from: every critical question, or the step's chapter (or chapters) without the critical ones while missing one fails the exam. */
export const stepPool = (rule, step, questions) => questions.filter((q) => (step.from === 'critical' ? q.critical : [step.chapter].flat().includes(q.chapter) && !(rule.criticalFails && q.critical)));

function shuffled(items, random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Random order, with the learner's weak questions first, then the least answered; `report` comes from `weakReport()`. */
export function byNeed(pool, { questions, seen }, random) {
  const weak = new Set(questions.map((row) => row.question.id));
  return shuffled(pool, random).sort((a, b) => weak.has(b.id) - weak.has(a.id) || (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0));
}

/** Draw question ids per the rule set, the most needed first, then shuffle them so a question's position never gives away its draw; chapter draws skip critical questions while missing one fails the exam. */
export function drawExam(rule, questions, report, random) {
  if (!rule.draw) throw new Error(`rule set ${rule.id} has no published draw`);
  const criticalIds = [];
  const ids = rule.draw.flatMap((step) => {
    const pool = stepPool(rule, step, questions);
    const picked = byNeed(pool, report, random).slice(0, step.count).map((q) => q.id);
    if (step.from === 'critical') criticalIds.push(...picked);
    return picked;
  });
  return { ids: shuffled(ids, random), criticalIds };
}

/** About how many more exams of `rule` until every question has come up, if each exam draws the least answered first; null without a draw. */
export function examsToCover(rule, questions, seen) {
  if (!rule.draw) return null;
  return Math.max(...rule.draw.map((step) => {
    const pool = stepPool(rule, step, questions);
    return Math.ceil(pool.filter((q) => !seen.has(q.id)).length / step.count);
  }));
}

/** Score a submitted exam against its own rule set; a blank answer is wrong. */
export function score(rule, questions, exam) {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const rows = exam.ids.map((id) => {
    const question = byId.get(id);
    const chosen = exam.answers[id] ?? null;
    return { question, chosen, right: chosen === question.answer, critical: exam.criticalIds.includes(id) };
  });
  const correct = rows.filter((row) => row.right).length;
  const criticalMissed = rule.criticalFails ? rows.filter((row) => row.critical && !row.right) : [];
  return { rows, correct, criticalMissed, passMark: rule.passMark, passed: correct >= rule.passMark && !criticalMissed.length };
}

/** The sentence that explains a result, shared by the result page and the share picture. */
export function resultReason(rule, exam, result) {
  const lead = exam.timedOut ? 'Hết giờ, bài đã tự nộp. ' : '';
  if (result.passed) return `${lead}Đúng ${result.correct}/${exam.ids.length} câu${rule.criticalFails ? ' và không sai câu điểm liệt' : ''}.`;
  if (failReason(result) === 'critical') return `${lead}Sai câu điểm liệt (câu số ${result.criticalMissed.map((row) => exam.ids.indexOf(row.question.id) + 1).join(', ')}). Sai câu điểm liệt là trượt, dù đúng bao nhiêu câu.`;
  return `${lead}Đúng ${result.correct} câu, cần ít nhất ${rule.passMark}.`;
}

/** Why an exam failed: 'critical', 'score', or null when it passed. */
export function failReason(result) {
  if (result.passed) return null;
  return result.criticalMissed.length ? 'critical' : 'score';
}

export function secondsLeft(exam, rule, nowMs) {
  return Math.max(0, rule.minutes * 60 - Math.floor((nowMs - exam.startedAt) / 1000));
}

/** Whole seconds from start to submit, never more than the rule set's time: an exam auto-submitted late, after the page was closed, still took exactly its minutes. */
export function timeTaken(rule, startedAt, at) {
  return Math.min(rule.minutes * 60, Math.max(0, Math.floor((at - startedAt) / 1000)));
}
