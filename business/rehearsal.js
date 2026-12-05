/** Thẻ bài and Diễn tập as pure functions: the lesson of one exercise for a gearbox, the rehearsal questions, scoring a pick under a simulator rule set. */

/** Fill `{tol}` (the default stop tolerance, or `{tol:<exercise id>}`) in cm and `{speed}` in km/h from a simulator rule set. */
export function fillRule(text, rule) {
  return text
    .replace(/\{tol(?::(\w+))?\}/g, (_, id) => String((rule.stopTolerance[id] ?? rule.stopTolerance.default) / 10))
    .replace(/\{speed\}/g, String(rule.speedLimit));
}

/** *20 giây*, *2 phút*. */
export function limitText(seconds) {
  return seconds % 60 ? `${seconds} giây` : `${seconds / 60} phút`;
}

const forGearbox = (gearbox) => (item) => gearbox !== 'automatic' || !item.manual;
const forRule = (rule) => (step) => !step.rule || step.rule === rule.id;
const pick = (gearbox, manual, auto) => (gearbox === 'automatic' && auto ? auto : manual);

/** Exercise `no`'s lesson for a gearbox and a rule set: steps without the manual-only ones and those of another rule set (`rule`), every text the gearbox's own with the rule's numbers (`{tol}` is this exercise's). */
export function lesson(course, rule, no, gearbox) {
  const { id } = rule.exercises.find((e) => e.no === no);
  const fill = (text) => fillRule(text.replace(/\{tol\}/g, `{tol:${id}}`), rule);
  const { goal, steps, look, traps } = course.exercises.find((e) => e.no === no).lesson;
  return {
    goal: fill(goal),
    steps: steps.filter(forGearbox(gearbox)).filter(forRule(rule)).map(({ text, auto, manual, ...step }) => ({ ...step, text: fill(pick(gearbox, text, auto)) })),
    look: look.map(fill),
    traps: traps.map(([trap, fix]) => [fill(trap), fill(fix)]),
  };
}

/** The fault `id` of exercise `no` (0: none), else among the general faults and the rule set's extra ones. */
export function findFault(rule, no, id) {
  const own = rule.exercises.find((e) => e.no === no)?.faults ?? [];
  return [...own, ...rule.general, ...rule.extra].find((f) => f.id === id);
}

/** The rehearsal questions of the rule set (those of another rule set, `rule`, left out), of exercise `no` only when given, for a gearbox: manual-only ones dropped, texts the gearbox's own with the rule's numbers. */
export function rehearsalQuestions(course, rule, no, gearbox) {
  return course.rehearsal.filter((q) => (!no || q.no === no) && forGearbox(gearbox)(q) && forRule(rule)(q)).map((q) => ({
    ...q,
    scene: fillRule(q.scene, rule),
    why: fillRule(pick(gearbox, q.why, q.whyAuto), rule),
    options: q.options.map((o) => ({ text: fillRule(pick(gearbox, o.text, o.auto), rule), fault: o.fault ? findFault(rule, q.no, o.fault) : null })),
  }));
}

const ORDERS = 6;

/**
 * A fresh rehearsal of exercise `no` (0: all eleven) with `count` questions, from the rule set's points. Each question draws the order of its options;
 * after an earlier attempt `before`, an odd step away from its draw, so two or three options never keep their order.
 */
export function startRehearsal(rule, no, count, random, before = null) {
  const draws = Array.from({ length: count }, (_, i) => (before ? (before.draws[i] + 1 + 2 * Math.floor(random() * (ORDERS / 2))) % ORDERS : Math.floor(random() * ORDERS)));
  return { no, draws, i: 0, score: rule.start, picked: null, log: [], stopped: null, done: false };
}

/** The option indexes in the order shown: permutation number `draw` of `count` options. */
export function optionOrder(draw, count) {
  const left = Array.from({ length: count }, (_, k) => k);
  let rest = draw;
  return Array.from({ length: count }, () => {
    const at = rest % left.length;
    rest = Math.floor(rest / left.length);
    return left.splice(at, 1)[0];
  });
}

/** Pick option `index` of `question`: a wrong pick takes its fault's points off (never below 0) or stops the attempt (đình chỉ), and is logged. */
export function answerRehearsal(state, question, index) {
  if (state.picked !== null || state.done) return state;
  const { fault } = question.options[index];
  if (!fault) return { ...state, picked: index };
  return {
    ...state,
    picked: index,
    score: fault.points === null ? state.score : Math.max(0, state.score - fault.points),
    stopped: state.stopped ?? (fault.points === null ? fault : null),
    log: [...state.log, { no: question.no, fault }],
  };
}

/** Move past an answered question; after the last one the rehearsal is done. */
export function nextQuestion(state, total) {
  if (state.picked === null) return state;
  const i = state.i + 1;
  return { ...state, i: Math.min(i, total - 1), picked: null, done: i >= total };
}

/** Đạt when the score reaches the rule set's pass mark and no đình chỉ fault was picked. */
export const rehearsalPassed = (state, rule) => state.score >= rule.passMark && !state.stopped;
