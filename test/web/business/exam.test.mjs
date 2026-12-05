import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentRuleSet, drawExam, examsToCover, failReason, resultReason, score, secondsLeft, selectableRuleSets, timeTaken, upcomingRuleSets } from '../../../src/web/business/exam.js';
import { seeded } from '../../helpers.mjs';

const OLD = { id: 'old', effective: '2025-06-01', questions: 4, minutes: 20, passMark: 3, criticalFails: true, draw: [{ from: 'critical', count: 1 }, { chapter: 1, count: 2 }, { chapter: 2, count: 1 }] };
const NEXT = { id: 'next', effective: '2027-03-01', questions: 3, minutes: 33, passMark: 3, criticalFails: false, draw: [{ chapter: 1, count: 2 }, { chapter: 2, count: 1 }] };
const BLANK = { id: 'blank', effective: '2028-01-01', questions: 50, minutes: 33, passMark: 45, criticalFails: false, draw: null };
const RULES = [OLD, NEXT, BLANK];
const QUESTIONS = [
  { id: 1, chapter: 1, answer: 1, critical: true },
  { id: 2, chapter: 1, answer: 2, critical: false },
  { id: 3, chapter: 1, answer: 1, critical: false },
  { id: 4, chapter: 1, answer: 3, critical: false },
  { id: 5, chapter: 2, answer: 1, critical: false },
  { id: 6, chapter: 2, answer: 2, critical: true },
];
const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
const reportOf = (missed, seen) => ({ questions: missed.map((id) => ({ question: byId.get(id) })), seen: new Map(seen) });
const NO_HISTORY = reportOf([], []);

for (const [today, current, upcoming, selectable] of [
  ['2024-01-01', 'old', ['old', 'next', 'blank'], ['old', 'next']],
  ['2026-12-01', 'old', ['next', 'blank'], ['old', 'next']],
  ['2027-02-28', 'old', ['next', 'blank'], ['old', 'next']],
  ['2027-03-01', 'next', ['blank'], ['next']],
  ['2028-06-01', 'blank', [], ['blank']],
]) {
  test(`rule sets on ${today}`, () => {
    assert.equal(currentRuleSet(RULES, today).id, current);
    assert.deepEqual(upcomingRuleSets(RULES, today).map((r) => r.id), upcoming.filter((id) => id !== current));
    assert.deepEqual(selectableRuleSets(RULES, today).map((r) => r.id), selectable);
  });
}

test('drawExam follows the draw, never repeats, keeps chapter draws off critical questions', () => {
  const criticalPositions = new Set();
  for (let seed = 1; seed <= 50; seed += 1) {
    const { ids, criticalIds } = drawExam(OLD, QUESTIONS, NO_HISTORY, seeded(seed));
    assert.equal(ids.length, OLD.questions);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(criticalIds.length, 1);
    assert.ok(byId.get(criticalIds[0]).critical);
    const others = ids.filter((id) => id !== criticalIds[0]);
    assert.ok(others.every((id) => !byId.get(id).critical));
    assert.deepEqual(others.map((id) => byId.get(id).chapter).sort(), [1, 1, 2]);
    criticalPositions.add(ids.indexOf(criticalIds[0]));
  }
  assert.equal(criticalPositions.size, OLD.questions);
});

test('drawExam takes critical questions from their chapter once missing one no longer fails', () => {
  assert.deepEqual(drawExam({ ...NEXT, draw: [{ chapter: 1, count: 4 }] }, QUESTIONS, NO_HISTORY, seeded(1)).ids.sort(), [1, 2, 3, 4]);
  assert.deepEqual(drawExam({ ...OLD, draw: [{ chapter: [1, 2], count: 4 }] }, QUESTIONS, NO_HISTORY, seeded(1)).ids.sort(), [2, 3, 4, 5], 'one step over two chapters, critical ones left out');
});

test('drawExam is reproducible with the same seed', () => {
  assert.deepEqual(drawExam(OLD, QUESTIONS, NO_HISTORY, seeded(9)), drawExam(OLD, QUESTIONS, NO_HISTORY, seeded(9)));
});

for (const [name, step, missed, seen, expected] of [
  ['weak questions before unseen ones', { chapter: 1, count: 2 }, [2, 3], [[2, 5], [3, 5]], [2, 3]],
  ['the least answered when none is weak', { chapter: 1, count: 2 }, [], [[2, 1], [3, 3]], [2, 4]],
  ['the least answered weak questions when they outnumber the places', { chapter: 1, count: 2 }, [2, 3, 4], [[2, 4], [3, 1], [4, 2]], [3, 4]],
  ['a weak critical question first', { from: 'critical', count: 1 }, [6], [[6, 9]], [6]],
]) {
  test(`drawExam picks ${name}`, () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      assert.deepEqual(drawExam({ ...OLD, draw: [step] }, QUESTIONS, reportOf(missed, seen), seeded(seed)).ids.sort(), expected);
    }
  });
}

test('drawExam picks at random among equally needed questions', () => {
  const rule = { ...OLD, draw: [{ chapter: 1, count: 1 }] };
  const drawn = new Set(Array.from({ length: 50 }, (_, seed) => drawExam(rule, QUESTIONS, NO_HISTORY, seeded(seed)).ids[0]));
  assert.deepEqual([...drawn].sort(), [2, 3, 4]);
});

test('examsToCover is the slowest draw step: unseen questions over the questions it draws per exam', () => {
  assert.equal(examsToCover(OLD, QUESTIONS, new Set()), 2, 'chapter 1 has three unseen questions and two places');
  assert.equal(examsToCover(OLD, QUESTIONS, new Set([1, 2, 3, 4, 5, 6])), 0);
  assert.equal(examsToCover(NEXT, QUESTIONS, new Set([2, 3])), 2, 'without critical fails, chapter 1 draws its critical question too; chapter 2 is the slowest');
  assert.equal(examsToCover(BLANK, QUESTIONS, new Set()), null);
});

test('drawExam refuses a rule set with no published draw', () => {
  assert.throws(() => drawExam(BLANK, QUESTIONS, NO_HISTORY, seeded(1)), /no published draw/);
});

const EXAM = { ids: [1, 2, 3, 5], criticalIds: [1] };
for (const [name, rule, answers, timedOut, text] of [
  ['passed with critical questions', OLD, { 1: 1, 2: 2, 3: 1, 5: 1 }, false, 'Đúng 4/4 câu và không sai câu điểm liệt.'],
  ['passed without critical questions', { ...OLD, criticalFails: false }, { 1: 1, 2: 2, 3: 1, 5: 1 }, false, 'Đúng 4/4 câu.'],
  ['failed on the critical question', OLD, { 1: 2, 2: 2, 3: 1, 5: 1 }, false, 'Sai câu điểm liệt (câu số 1). Sai câu điểm liệt là trượt, dù đúng bao nhiêu câu.'],
  ['failed on score', OLD, { 1: 1, 2: 1, 3: 2, 5: 1 }, false, 'Đúng 2 câu, cần ít nhất 3.'],
  ['timed out', OLD, { 1: 1 }, true, 'Hết giờ, bài đã tự nộp. Đúng 1 câu, cần ít nhất 3.'],
]) {
  test(`resultReason: ${name}`, () => {
    const exam = { ...EXAM, answers, timedOut };
    assert.equal(resultReason(rule, exam, score(rule, QUESTIONS, exam)), text);
  });
}
for (const [name, rule, answers, correct, passed, reason] of [
  ['all right', OLD, { 1: 1, 2: 2, 3: 1, 5: 1 }, 4, true, null],
  ['one wrong, at the pass mark', OLD, { 1: 1, 2: 2, 3: 2, 5: 1 }, 3, true, null],
  ['one blank counts as wrong', OLD, { 1: 1, 2: 2, 3: 1 }, 3, true, null],
  ['below the pass mark', OLD, { 1: 1, 2: 1, 3: 2, 5: 1 }, 2, false, 'score'],
  ['critical wrong fails at 3/4', OLD, { 1: 2, 2: 2, 3: 1, 5: 1 }, 3, false, 'critical'],
  ['critical wrong passes when the rule set dropped it', { ...OLD, criticalFails: false }, { 1: 2, 2: 2, 3: 1, 5: 1 }, 3, true, null],
]) {
  test(`score: ${name}`, () => {
    const result = score(rule, QUESTIONS, { ...EXAM, answers });
    assert.equal(result.correct, correct);
    assert.equal(result.passed, passed);
    assert.equal(failReason(result), reason);
    assert.equal(result.rows.length, 4);
  });
}

test('a critical-flagged question drawn from a chapter never fails the exam', () => {
  const result = score(OLD, QUESTIONS, { ids: [6, 2, 3, 5], criticalIds: [], answers: { 2: 2, 3: 1, 5: 1 } });
  assert.deepEqual(result.criticalMissed, []);
  assert.equal(result.passed, true);
});

for (const [elapsedMs, left] of [[0, 1200], [1500, 1199], [1_199_000, 1], [1_200_000, 0], [5_000_000, 0]]) {
  test(`secondsLeft after ${elapsedMs} ms`, () => assert.equal(secondsLeft({ startedAt: 1000 }, OLD, 1000 + elapsedMs), left));
}

for (const [elapsedMs, taken] of [[0, 0], [1999, 1], [754_000, 754], [1_200_000, 1200], [5_000_000, 1200], [-3000, 0]]) {
  test(`timeTaken after ${elapsedMs} ms`, () => assert.equal(timeTaken(OLD, 1000, 1000 + elapsedMs), taken));
}
