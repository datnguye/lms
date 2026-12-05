import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coverage, weakReport } from '../../../src/web/business/weak.js';

const QUESTIONS = [
  { id: 1, chapter: 1, options: ['a', 'b'], answer: 1, critical: true },
  { id: 2, chapter: 1, options: ['a', 'b', 'c'], answer: 2, critical: false },
  { id: 3, chapter: 2, options: ['a', 'b'], answer: 1, critical: false },
  { id: 4, chapter: 2, options: ['a', 'b'], answer: 2, critical: false },
];
const MODULE = { id: 'm', rules: [{ id: 'r' }], chapters: [{ id: 1, name: 'Một', short: '1' }, { id: 2, name: 'Hai', short: '2' }], questions: QUESTIONS };
const attempt = (at, answers, ids = [1, 2, 3, 4]) => ({ at, exam: { rule: 'r', ids, criticalIds: [1], answers } });
const ids = (report) => report.questions.map((row) => row.question.id);

test('no history: nothing to review and every chapter unseen', () => {
  const report = weakReport(MODULE, [], []);
  assert.deepEqual(report.questions, []);
  assert.deepEqual(report.chapters.map((c) => [c.id, c.seen, c.wrong]), [[1, 0, 0], [2, 0, 0]]);
  assert.deepEqual(report.critical, { seen: 0, wrong: 0 });
  assert.equal(report.mastered, 0);
});

test('wrong and blank answers count as misses; right ones never list', () => {
  const report = weakReport(MODULE, [attempt(10, { 1: 1, 2: 3, 4: 2 })], []);
  assert.deepEqual(ids(report), [2, 3]);
  const [two, three] = report.questions;
  assert.deepEqual([two.seen, two.wrong, two.lastChosen, two.lastWrongAt, two.mastered], [1, 1, 3, 10, false]);
  assert.equal(three.lastChosen, null);
});

test('rows rank by misses, then miss rate, then the latest miss', () => {
  const history = [
    attempt(30, { 1: 2, 2: 2, 3: 1, 4: 1 }),
    attempt(20, { 2: 1, 3: 2, 4: 1 }, [2, 3, 4]),
    attempt(10, { 1: 2, 2: 2, 3: 2, 4: 1 }),
  ];
  assert.deepEqual(ids(weakReport(MODULE, history, [])), [4, 1, 3, 2]);
  assert.deepEqual(ids(weakReport(MODULE, [attempt(20, { 2: 1 }, [2]), attempt(10, { 3: 2 }, [3])], [])), [2, 3]);
  assert.deepEqual(ids(weakReport(MODULE, [attempt(10, { 3: 2, 2: 1 }, [3, 2])], [])), [2, 3]);
});

test('two right answers in a row, from exams or drills, master a question until it is missed again', () => {
  const history = [attempt(10, { 1: 1, 2: 1, 3: 1, 4: 2 })];
  assert.deepEqual(ids(weakReport(MODULE, history, [{ id: 2, chosen: 2, at: 20 }])), [2]);
  const mastered = weakReport(MODULE, history, [{ id: 2, chosen: 2, at: 20 }, { id: 2, chosen: 2, at: 30 }]);
  assert.deepEqual(ids(mastered), []);
  assert.equal(mastered.mastered, 1);
  assert.deepEqual(mastered.missed.map((row) => [row.question.id, row.mastered]), [[2, true]]);
  const missedAgain = weakReport(MODULE, [attempt(40, { 2: 1 }, [2]), ...history], [{ id: 2, chosen: 2, at: 20 }, { id: 2, chosen: 2, at: 30 }]);
  assert.deepEqual(ids(missedAgain), [2]);
  assert.equal(missedAgain.questions[0].wrong, 2);
});

test('a drill miss keeps the drill choice as the last answer', () => {
  const report = weakReport(MODULE, [attempt(10, { 1: 1, 2: 1, 3: 1, 4: 2 })], [{ id: 2, chosen: 3, at: 20 }]);
  assert.deepEqual([report.questions[0].lastChosen, report.questions[0].lastWrongAt, report.questions[0].seen], [3, 20, 2]);
});

test('chapters and critical questions sum every answer', () => {
  const report = weakReport(MODULE, [attempt(10, { 1: 2, 2: 2, 3: 2, 4: 2 })], [{ id: 3, chosen: 1, at: 20 }]);
  assert.deepEqual(report.chapters.map((c) => [c.id, c.name, c.short, c.seen, c.wrong]), [[1, 'Một', '1', 2, 1], [2, 'Hai', '2', 3, 1]]);
  assert.deepEqual(report.critical, { seen: 1, wrong: 1 });
});

test('seen counts every answered question, missed or not', () => {
  const report = weakReport(MODULE, [attempt(10, { 1: 1, 2: 1 }, [1, 2])], [{ id: 2, chosen: 2, at: 20 }]);
  assert.deepEqual([...report.seen], [[1, 1], [2, 2]]);
});

test('a question answered right once is learned, even when missed later; the last answer time is kept', () => {
  const report = weakReport(MODULE, [attempt(10, { 1: 1, 2: 1 }, [1, 2, 3])], [{ id: 1, chosen: 2, at: 20 }]);
  assert.deepEqual([...report.learned], [1]);
  assert.deepEqual([...report.lastAt], [[1, 20], [2, 10], [3, 10]]);
});

test('drills for questions outside the bank are ignored', () => {
  assert.deepEqual(weakReport(MODULE, [], [{ id: 99, chosen: 1, at: 7 }]).chapters.map((c) => c.seen), [0, 0]);
});

test('coverage counts the questions answered at least once, blanks included, and those ever answered right', () => {
  const none = weakReport(MODULE, [], []);
  assert.deepEqual(coverage(QUESTIONS, none), { total: 4, seen: 0, right: 0 });
  const report = weakReport(MODULE, [attempt(10, { 1: 1, 2: 1 }, [1, 2, 3])], [{ id: 2, chosen: 2, at: 20 }]);
  assert.deepEqual(coverage(QUESTIONS, report), { total: 4, seen: 3, right: 2 });
  assert.deepEqual(coverage(QUESTIONS.slice(0, 2), report), { total: 2, seen: 2, right: 2 });
});
