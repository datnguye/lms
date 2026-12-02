import { drawExam, failReason, score, secondsLeft as left, selectableRuleSets } from './exam.js';
import { weakReport } from './weak.js';

/** The local calendar date of `ms` as YYYY-MM-DD. */
export function localDate(ms) {
  const d = new Date(ms);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('-');
}

export const ruleById = (module, id) => module.rules.find((rule) => rule.id === id);

const GEARBOXES = ['manual', 'automatic'];

/** An exam or saved attempt still matches the module: its rule set exists and every question id is in the bank. */
export function isValidAttempt(module, exam) {
  return Boolean(exam && ruleById(module, exam.rule) && Array.isArray(exam.ids) && exam.ids.every((id) => module.questions[id - 1])
    && Array.isArray(exam.criticalIds) && exam.answers && typeof exam.answers === 'object');
}

/** A learner's exams, history and chosen rule set per module, kept in `storage`; `now()` is ms since epoch. */
export function createProgress({ storage, now, random }) {
  const key = (module, name) => `lms:${module.id}:${name}`;
  const today = () => localDate(now());

  function exam(module) {
    const saved = storage.get(key(module, 'exam'), null);
    return isValidAttempt(module, saved) && Array.isArray(saved.flagged) ? saved : null;
  }

  function history(module) {
    const saved = storage.get(key(module, 'history'), []);
    return Array.isArray(saved) ? saved : [];
  }

  function drills(module) {
    const saved = storage.get(key(module, 'drill'), []);
    return Array.isArray(saved) ? saved : [];
  }

  function running(module) {
    const saved = exam(module);
    return saved && !saved.submitted ? saved : null;
  }

  function update(module, change) {
    const saved = running(module);
    if (!saved) return null;
    change(saved);
    storage.set(key(module, 'exam'), saved);
    return saved;
  }

  const secondsLeft = (module, saved) => left(saved, ruleById(module, saved.rule), now());
  const expired = (module, saved) => secondsLeft(module, saved) <= 0;

  function submit(module) {
    const timedOut = running(module) ? expired(module, running(module)) : false;
    const saved = update(module, (e) => { e.submitted = true; });
    if (!saved) return null;
    const rule = ruleById(module, saved.rule);
    const result = score(rule, module.questions, saved);
    const snapshot = { rule: saved.rule, ids: saved.ids, criticalIds: saved.criticalIds, answers: saved.answers, startedAt: saved.startedAt, timedOut };
    const entry = { at: now(), startedAt: saved.startedAt, rule: rule.id, correct: result.correct, total: saved.ids.length, passed: result.passed, failReason: failReason(result), passMark: rule.passMark, exam: snapshot };
    storage.set(key(module, 'history'), [entry, ...history(module)]);
    return saved;
  }

  /** 'running' while time is left; 'expired' after submitting a run-out exam; 'none' when nothing is running. */
  function guard(module) {
    const saved = running(module);
    if (!saved) return 'none';
    if (!expired(module, saved)) return 'running';
    submit(module);
    return 'expired';
  }

  function choices(module) { return selectableRuleSets(module.rules, today()); }

  function selectedRule(module) {
    const options = choices(module);
    return options.find((rule) => rule.id === storage.get(key(module, 'pick'), null)) ?? options[0];
  }

  return {
    today,
    exam,
    running,
    history,
    secondsLeft,
    expired,
    guard,
    submit,
    choices,
    selectedRule,
    pick(module, ruleId) { storage.set(key(module, 'pick'), ruleId); },
    /** A saved attempt by its start time, with its submit time `at`; null when missing or no longer valid. */
    attempt(module, startedAt) {
      const entry = history(module).find((h) => String(h.startedAt) === String(startedAt));
      return isValidAttempt(module, entry?.exam) ? { ...entry.exam, at: entry.at } : null;
    },
    start(module) {
      if (guard(module) === 'running') storage.drop(key(module, 'exam'));
      const rule = selectedRule(module);
      const started = { rule: rule.id, ...drawExam(rule, module.questions, random), answers: {}, flagged: [], current: 0, startedAt: now(), submitted: false };
      storage.set(key(module, 'exam'), started);
      return started;
    },
    answer(module, choice) {
      const saved = running(module);
      const question = saved && module.questions[saved.ids[saved.current] - 1];
      if (!question || choice < 1 || choice > question.options.length) return null;
      return update(module, (e) => { e.answers[question.id] = choice; });
    },
    moveTo(module, index) {
      const saved = running(module);
      if (!saved || index < 0 || index >= saved.ids.length) return null;
      return update(module, (e) => { e.current = index; });
    },
    toggleFlag(module) {
      return update(module, (e) => {
        const id = e.ids[e.current];
        e.flagged = e.flagged.includes(id) ? e.flagged.filter((x) => x !== id) : [...e.flagged, id];
      });
    },
    submitExpired(modules) {
      return modules.flatMap((module) => {
        const saved = running(module);
        return saved && guard(module) === 'expired' ? [{ module, exam: saved }] : [];
      });
    },
    clearHistory(module) { storage.drop(key(module, 'history')); storage.drop(key(module, 'drill')); },
    weak(module) { return weakReport(module, history(module).filter((entry) => isValidAttempt(module, entry.exam)), drills(module)); },
    /** Record one drill answer on the Câu hay sai page; null when the question or choice is not in the bank. */
    practise(module, questionId, choice) {
      const question = module.questions[questionId - 1];
      if (!question || choice < 1 || choice > question.options.length) return null;
      storage.set(key(module, 'drill'), [...drills(module), { id: questionId, chosen: choice, at: now() }]);
      return { right: choice === question.answer };
    },
    /** The gearbox for the auto-driven exam, remembered per module; `manual` until chosen. */
    gearbox(module, value) {
      if (value) storage.set(key(module, 'gearbox'), value);
      const saved = storage.get(key(module, 'gearbox'), null);
      return GEARBOXES.includes(saved) ? saved : 'manual';
    },
    theme(value) {
      if (value) storage.set('lms:theme', value);
      return storage.get('lms:theme', null);
    },
  };
}
