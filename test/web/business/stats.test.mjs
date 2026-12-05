import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attemptsTaken, averageScore, chapterAccuracy, readiness, scoreSeries, timeSummary } from '../../../src/web/business/stats.js';

const RULE = { id: 'r', questions: 30, minutes: 20, passMark: 27, criticalFails: true };
const OTHER = { ...RULE, id: 'other' };
const entry = (i, { passed = true, failReason = null, rule = 'r', seconds = 600 } = {}) => ({ rule, startedAt: i * 10_000_000, at: i * 10_000_000 + seconds * 1000, correct: passed ? 28 : 20, total: 30, passed, failReason });
const history = (...rows) => rows.map((row, i) => entry(100 - i, row));
const COVER = (seen) => ({ total: 100, seen, right: seen });

for (const [name, rows, seen, rule, want] of [
  ['ready: 4 of the last 5 passed, 90% met, no critical miss', [{}, {}, { passed: false, failReason: 'score' }, {}, {}], 90, RULE, { ready: true, enough: true, next: null, checks: [['passes', true, 4, 5], ['coverage', true, 90], ['critical', true, 5]] }],
  ['two misses in the last five', [{}, { passed: false, failReason: 'score' }, {}, { passed: false, failReason: 'score' }, {}], 95, RULE, { ready: false, enough: true, next: 'passes', checks: [['passes', false, 3, 5], ['coverage', true, 95], ['critical', true, 5]] }],
  ['too few questions met', [{}, {}, {}, {}, {}], 60, RULE, { ready: false, enough: true, next: 'coverage', checks: [['passes', true, 5, 5], ['coverage', false, 60], ['critical', true, 5]] }],
  ['a critical miss among the last five', [{}, {}, { passed: false, failReason: 'critical' }, {}, {}], 99, RULE, { ready: false, enough: true, next: 'critical', checks: [['passes', true, 4, 5], ['coverage', true, 99], ['critical', false, 5]] }],
  ['fewer than five attempts', [{}, {}], 99, RULE, { ready: false, enough: false, next: 'passes', checks: [['passes', false, 2, 2], ['coverage', true, 99], ['critical', true, 2]] }],
  ['no attempt yet: the critical check is not met either', [], 99, RULE, { ready: false, enough: false, next: 'passes', checks: [['passes', false, 0, 0], ['coverage', true, 99], ['critical', false, 0]] }],
  ['no critical questions under the new rules', [{ rule: 'other' }, { rule: 'other' }, { rule: 'other' }, { rule: 'other' }, { rule: 'other' }, {}], 90, { ...OTHER, criticalFails: false }, { ready: true, enough: true, next: null, checks: [['passes', true, 5, 5], ['coverage', true, 90]] }],
]) {
  test(`readiness: ${name}`, () => {
    const got = readiness({ history: history(...rows), rule, cover: COVER(seen) });
    assert.deepEqual({ ...got, checks: got.checks.map((c) => [c.id, c.ok, ...(c.id === 'passes' ? [c.passes, c.total] : c.id === 'coverage' ? [c.percent] : [c.total])]) }, want);
  });
}

test('the score series keeps up to 20 attempts of the rule set, oldest first', () => {
  const rows = Array.from({ length: 23 }, (_, i) => entry(100 - i, { passed: i % 2 === 0 }));
  const series = scoreSeries([entry(200, { rule: 'other' }), ...rows], RULE);
  assert.equal(series.length, 20);
  assert.deepEqual(series.at(-1), { at: rows[0].at, correct: 28, total: 30, passed: true, failReason: null });
  assert.ok(series[0].at < series.at(-1).at);
});

test('chapters are ranked weakest first, the critical ones included, and chapters never answered come last', () => {
  const report = { chapters: [{ id: 1, short: 'A', name: 'Chương A', seen: 10, wrong: 2 }, { id: 2, short: 'B', name: 'Chương B', seen: 0, wrong: 0 }, { id: 3, short: 'C', name: 'Chương C', seen: 4, wrong: 3 }], critical: { seen: 5, wrong: 1 } };
  assert.deepEqual(chapterAccuracy(report).map((c) => [c.id, c.right, c.seen, c.percent]), [[3, 1, 4, 25], [1, 8, 10, 80], ['critical', 4, 5, 80], [2, 0, 0, null]]);
});

test('time taken: average, fastest and slowest of the last 10 attempts of the rule set; none gives null', () => {
  const rows = [300, 600, 900, ...Array(10).fill(1200)].map((seconds, i) => entry(100 - i, { seconds }));
  assert.deepEqual(timeSummary([entry(200, { rule: 'other', seconds: 1 }), ...rows], RULE), { average: 1020, fastest: 300, slowest: 1200, count: 10 });
  assert.equal(timeSummary([], RULE), null);
});

test('the average score is over the last five attempts of the rule set; none gives null', () => {
  const rows = [{}, {}, { passed: false }, {}, { passed: false }, { passed: false }].map((row, i) => entry(100 - i, row));
  assert.deepEqual(averageScore([entry(200, { rule: 'other' }), ...rows], RULE), { average: 24.8, total: 30, count: 5 });
  assert.equal(averageScore([], RULE), null);
});

test('attempts taken count every attempt of the rule set and its passes', () => {
  assert.deepEqual(attemptsTaken([entry(3), entry(2, { passed: false }), entry(1, { rule: 'other' })], RULE), { total: 2, passes: 1 });
});
