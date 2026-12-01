/** Check one module's data against the spec; every problem is a Vietnamese sentence for the page, an empty list means well-formed. */

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function questionProblems(module, questions, imageNames) {
  const chapters = new Set(module.chapters.map((c) => c.id));
  const images = imageNames && new Set(imageNames);
  const problems = questions.every((q, i) => q.id === i + 1) ? [] : ['id câu hỏi phải liên tục từ 1'];
  for (const q of questions) {
    if (q.options.length < 2 || q.options.length > 4) problems.push(`câu ${q.id} cần 2 đến 4 đáp án`);
    if (!Number.isInteger(q.answer) || q.answer < 1 || q.answer > q.options.length) problems.push(`câu ${q.id} có answer ${q.answer} nhưng chỉ ${q.options.length} đáp án`);
    if (!chapters.has(q.chapter)) problems.push(`câu ${q.id} thuộc chương ${q.chapter}, chương này không có trong chapters`);
    if (images && q.image && !images.has(q.image)) problems.push(`câu ${q.id} thiếu images/${q.image}`);
  }
  return problems;
}

function drawProblems(rule, questions) {
  const total = rule.draw.reduce((sum, step) => sum + step.count, 0);
  const problems = total === rule.questions ? [] : [`bộ luật ${rule.id}: draw cộng lại ${total}, không phải ${rule.questions}`];
  for (const step of rule.draw) {
    const critical = step.from === 'critical';
    const pool = questions.filter((q) => (critical ? q.critical : q.chapter === step.chapter && !q.critical)).length;
    if (pool < step.count) problems.push(`bộ luật ${rule.id}: rút ${step.count} câu từ ${critical ? 'câu điểm liệt' : `chương ${step.chapter}`}, nhưng chỉ có ${pool}`);
    if (critical && !rule.criticalFails) problems.push(`bộ luật ${rule.id}: có lượt rút điểm liệt thì criticalFails phải là true`);
  }
  return problems;
}

function ruleProblems(rules, questions) {
  if (!rules.length) return ['không có bộ luật thi nào'];
  const problems = new Set(rules.map((r) => r.id)).size === rules.length ? [] : ['id bộ luật phải duy nhất'];
  rules.forEach((rule, i) => {
    if (!DATE.test(rule.effective)) problems.push(`bộ luật ${rule.id}: effective phải là YYYY-MM-DD`);
    else if (i && rule.effective <= rules[i - 1].effective) problems.push(`bộ luật ${rule.id}: effective phải tăng dần`);
    if (!(rule.passMark >= 1 && rule.passMark <= rule.questions)) problems.push(`bộ luật ${rule.id}: passMark phải từ 1 đến ${rule.questions}`);
    if (!(rule.minutes > 0)) problems.push(`bộ luật ${rule.id}: minutes phải lớn hơn 0`);
    if (rule.draw) problems.push(...drawProblems(rule, questions));
  });
  return problems;
}

/** `imageNames` is null in the browser, which cannot list a folder; the tests pass the real list. */
export function moduleProblems(module, questions, imageNames) {
  return [...questionProblems(module, questions, imageNames), ...ruleProblems(module.rules, questions)];
}

/** Split a fetched dataset into usable modules (by `order`) and refused ones with their reasons. */
export function buildCatalog(dataset) {
  const modules = [];
  const refused = [];
  for (const entry of dataset.entries) {
    const problems = entry.error ? [entry.error] : moduleProblems(entry.module, entry.questions, null);
    if (problems.length) refused.push({ id: entry.id, problems });
    else modules.push({ ...entry.module, id: entry.id, questions: entry.questions });
  }
  return { modules: modules.sort((a, b) => a.order - b.order), refused };
}
