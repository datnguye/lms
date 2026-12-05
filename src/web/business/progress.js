import { isTable } from './catalog.js';
import { drawExam, failReason, questionOf, score, secondsLeft as left, selectableRuleSets } from './exam.js';
import { stageLeft, stagesOf } from './stages.js';
import { weakReport } from './weak.js';

/** The local calendar date of `ms` as YYYY-MM-DD. */
export function localDate(ms) {
  const d = new Date(ms);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('-');
}

export const ruleById = (module, id) => module.rules.find((rule) => rule.id === id);

const GEARBOXES = ['manual', 'automatic'];
const RECENT = 5;
const STEADY = 4;
const LAST_EXERCISE = 11;

/** An exam or saved attempt still matches the module: its rule set exists and every question id is in the bank. */
export function isValidAttempt(module, exam) {
  return Boolean(exam && ruleById(module, exam.rule) && Array.isArray(exam.ids) && exam.ids.every((id) => questionOf(module, id))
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

  function sim(module) {
    const saved = storage.get(key(module, 'sim'), {});
    const ok = isTable(saved) ? saved : {};
    return {
      seen: Array.isArray(ok.seen) ? [...new Set(ok.seen.filter((no) => Number.isInteger(no) && no >= 1 && no <= LAST_EXERCISE))] : [],
      rehearsal: Number.isFinite(ok.rehearsal?.score) && typeof ok.rehearsal.pass === 'boolean' && (ok.rehearsal.rule ?? selectedRule(module).id) === selectedRule(module).id ? ok.rehearsal : null,
      checks: isTable(ok.checks) ? ok.checks : {},
    };
  }

  const saveSim = (module, change) => storage.set(key(module, 'sim'), { ...sim(module), ...change });

  function weak(module) { return weakReport(module, history(module).filter((entry) => isValidAttempt(module, entry.exam)), drills(module)); }

  /** The Học từ đầu stages, each with the question ids still to learn, next one first. */
  function stages(module, report = weak(module)) {
    return stagesOf(module).map((stage) => ({ ...stage, left: stageLeft(stage, report) }));
  }

  function pins() {
    const saved = storage.get('lms:pins', []);
    return Array.isArray(saved) ? saved : [];
  }

  /** How many of the last five attempts passed. */
  function recent(module) {
    const last = history(module).slice(0, RECENT);
    return { passes: last.filter((h) => h.passed).length, total: last.length };
  }

  /** The exercises not opened yet, in order. */
  function unseen(module) {
    const { seen } = sim(module);
    return (module.course?.exercises ?? []).map((e) => e.no).filter((no) => !seen.includes(no));
  }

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
      const started = { rule: rule.id, ...drawExam(rule, module.questions, weak(module), random), answers: {}, flagged: [], current: 0, startedAt: now(), submitted: false };
      storage.set(key(module, 'exam'), started);
      return started;
    },
    answer(module, choice) {
      const saved = running(module);
      const question = saved && questionOf(module, saved.ids[saved.current]);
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
    weak,
    stages,
    /** Ghim: the licence classes kept at the top of the catalogue. */
    pins,
    togglePin(id) { storage.set('lms:pins', pins().includes(id) ? pins().filter((x) => x !== id) : [...pins(), id]); },
    /** Tiến độ sa hình (`lms:<id>:sim`): exercises seen, the last full rehearsal `{ at, score, pass }`, the ticked exam-day items. */
    sim,
    recent,
    unseen,
    see(module, no) {
      const { seen } = sim(module);
      if (!seen.includes(no)) saveSim(module, { seen: [...seen, no] });
    },
    rehearsed(module, score, pass) { saveSim(module, { rehearsal: { at: now(), score, pass, rule: selectedRule(module).id } }); },
    check(module, item, on) { saveSim(module, { checks: { ...sim(module).checks, [item]: on } }); },
    /**
     * Nên làm tiếp, in this order: resume the running exam; when never examined, the first opening stage not finished, then theory; the weak questions while under 4 of the last 5 attempts
     * passed; the first sa hình exercise not seen; a full rehearsal until the last one passed; the exam day, or one more exam.
     */
    nextStep(module) {
      if (running(module)) return { kind: 'resume' };
      const { passes, total } = recent(module);
      if (!total) {
        const stage = stages(module).find((s) => s.opening && s.left.length);
        return stage ? { kind: 'stage', no: stage.no } : { kind: 'theory' };
      }
      const misses = weak(module).questions.length;
      if (passes < STEADY && misses) return { kind: 'weak', passes, total, misses };
      const left = unseen(module);
      if (left.length) return { kind: 'learn', no: left[0], left: left.length };
      if (module.simulator && !sim(module).rehearsal?.pass) return { kind: 'rehearse' };
      return { kind: module.day ? 'day' : 'exam' };
    },
    /** Record one drill answer on the Câu hay sai page; null when the question or choice is not in the bank. */
    practise(module, questionId, choice) {
      const question = questionOf(module, questionId);
      if (!question || choice < 1 || choice > question.options.length) return null;
      storage.set(key(module, 'drill'), [...drills(module), { id: questionId, chosen: choice, at: now() }]);
      return { right: choice === question.answer };
    },
    /** Xe bạn thi: the gearbox for every sa hình page, remembered per module; `manual` until chosen. */
    gearbox(module, value) {
      if (value) storage.set(key(module, 'gearbox'), value);
      const saved = storage.get(key(module, 'gearbox'), null);
      return GEARBOXES.includes(saved) ? saved : 'manual';
    },
    /** Trò chơi (`lms:<id>:game`): the best score and the Âm thanh off / Chờ tôi đọc xong choices, cleaned here; every other mode's sub-key kept as saved (each mode cleans its own); a `patch` is merged in and saved. */
    game(module, patch) {
      const saved = storage.get(key(module, 'game'), {});
      const ok = isTable(saved) ? saved : {};
      const current = { ...ok, best: Number.isFinite(ok.best) && ok.best > 0 ? ok.best : 0, muted: ok.muted === true, untimed: ok.untimed === true };
      if (!patch) return current;
      const next = { ...current, ...patch };
      storage.set(key(module, 'game'), next);
      return next;
    },
    /** Chỗ đang đọc: the question at the top of a study page last time, per module and page; null forgets it. */
    studyAt(module, page, id) {
      const saved = storage.get(key(module, 'study'), {});
      const places = saved && !Array.isArray(saved) && typeof saved === 'object' ? saved : {};
      if (id === undefined) return places[page] ?? null;
      const rest = Object.fromEntries(Object.entries(places).filter(([at]) => at !== page));
      storage.set(key(module, 'study'), id === null ? rest : { ...rest, [page]: id });
      return id;
    },
    /** Đang học: the ids of the modules with any attempt or drill kept in this browser. */
    learning(modules) {
      return modules.filter((module) => history(module).length || drills(module).length).map((module) => module.id);
    },
    theme(value) {
      if (value) storage.set('lms:theme', value);
      return storage.get('lms:theme', null);
    },
  };
}
