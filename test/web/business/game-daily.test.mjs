import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, cleanDaily, DAILY_QUESTIONS, dailyQuestions, dailyStatus, mergeDaily, recordDaily, scoreDaily } from '../../../src/web/business/game-daily.js';

const question = (id, chapter) => ({ id, chapter, text: `q${id}`, options: ['a', 'b'], answer: 1, critical: id % 10 === 0, image: null });
const bank = (sizes) => sizes.flatMap((size, c) => Array.from({ length: size }, (_, i) => question((c + 1) * 100 + i, c + 1)));
const moduleOf = (sizes, id = 'b') => ({ id, chapters: sizes.map((_, i) => ({ id: i + 1 })), questions: bank(sizes) });
const DRAW = { draw: [{ from: 'critical', count: 1 }, { chapter: 1, count: 8 }, { chapter: [2, 3], count: 2 }] };
const RUN = { score: 1200, right: 15, answered: 18 };
const day = (date, streak = 1, longest = streak) => ({ date, score: 900, right: 9, answered: 10, streak, longest });
const ids = (questions) => questions.map((q) => q.id);

test('dailyQuestions: 20 distinct questions, the same for a module and date, another set the next day or on another module', () => {
  const m = moduleOf([30, 30, 30, 30]);
  const today = dailyQuestions(m, DRAW, '2026-12-05');
  assert.equal(today.length, DAILY_QUESTIONS);
  assert.equal(new Set(ids(today)).size, DAILY_QUESTIONS);
  assert.deepEqual(ids(dailyQuestions(m, DRAW, '2026-12-05')), ids(today));
  assert.notDeepEqual(ids(dailyQuestions(m, DRAW, '2026-12-06')), ids(today));
  assert.notDeepEqual(ids(dailyQuestions({ ...m, id: 'a1' }, DRAW, '2026-12-05')), ids(today));
});

test('dailyQuestions: only the chapters of the rule set, spread evenly across them', () => {
  const picked = dailyQuestions(moduleOf([30, 30, 30, 30]), DRAW, '2026-12-05');
  const per = (c) => picked.filter((q) => q.chapter === c).length;
  assert.equal(per(4), 0);
  assert.ok([1, 2, 3].every((c) => per(c) >= 6 && per(c) <= 7));
});

test('dailyQuestions: every chapter without a draw; small chapters run out and the rest fill up; a tiny bank gives what it has', () => {
  const picked = dailyQuestions(moduleOf([2, 30]), {}, '2026-12-05');
  assert.equal(picked.length, DAILY_QUESTIONS);
  assert.equal(picked.filter((q) => q.chapter === 1).length, 2);
  assert.equal(dailyQuestions(moduleOf([3, 4]), { draw: [] }, '2026-12-05').length, 7);
});

test('addDays crosses months, years and leap days', () => {
  for (const [date, days, want] of [['2026-12-31', 1, '2027-01-01'], ['2026-03-01', -1, '2026-02-28'], ['2028-03-01', -1, '2028-02-29'], ['2026-12-05', 0, '2026-12-05']]) assert.equal(addDays(date, days), want);
});

test('cleanDaily keeps only the shape the page writes', () => {
  assert.deepEqual(cleanDaily({ ...day('2026-12-05'), extra: 1 }), day('2026-12-05'));
  for (const bad of [null, [], 'x', { ...day('2026-12-05'), date: 5 }, { ...day('2026-12-05'), date: '5/12/2026' }, { ...day('2026-12-05'), score: -1 }, { ...day('2026-12-05'), right: 1.5 },
    { ...day('2026-12-05'), right: 11 }, { ...day('2026-12-05'), streak: 0, longest: 0 }, day('2026-12-05', 3, 2)]) assert.equal(cleanDaily(bad), null);
});

test('dailyStatus: played today, the streak alive through yesterday, broken after a missed day', () => {
  const cases = [
    [undefined, { played: null, streak: 0, longest: 0 }],
    [day('2026-12-05', 4, 6), { played: day('2026-12-05', 4, 6), streak: 4, longest: 6 }],
    [day('2026-12-04', 4, 6), { played: null, streak: 4, longest: 6 }],
    [day('2026-12-03', 4, 6), { played: null, streak: 0, longest: 6 }],
  ];
  for (const [saved, want] of cases) assert.deepEqual(dailyStatus(saved, '2026-12-05'), want);
});

test('recordDaily: the first run of the day scores and grows the streak; a replay changes nothing', () => {
  const cases = [
    [undefined, { date: '2026-12-05', ...RUN, streak: 1, longest: 1 }],
    [day('2026-12-04', 4, 4), { date: '2026-12-05', ...RUN, streak: 5, longest: 5 }],
    [day('2026-12-03', 4, 9), { date: '2026-12-05', ...RUN, streak: 1, longest: 9 }],
    [day('2026-12-05', 2), day('2026-12-05', 2)],
    [day('2026-11-30', 1), { date: '2026-12-01', ...RUN, streak: 2, longest: 2 }, '2026-12-01'],
  ];
  for (const [saved, want, today = '2026-12-05'] of cases) assert.deepEqual(recordDaily(saved, today, RUN), want);
});

test('scoreDaily: the day marked at the start gets the run\'s score, keeping its streak; an unmarked day is recorded as the first run', () => {
  const START = { score: 0, right: 0, answered: 0 };
  const started = recordDaily(day('2026-12-04', 4, 6), '2026-12-05', START);
  assert.deepEqual(started, { date: '2026-12-05', ...START, streak: 5, longest: 6 });
  assert.deepEqual(scoreDaily(started, '2026-12-05', RUN), { date: '2026-12-05', ...RUN, streak: 5, longest: 6 });
  assert.deepEqual(scoreDaily(undefined, '2026-12-05', RUN), { date: '2026-12-05', ...RUN, streak: 1, longest: 1 });
});

test('mergeDaily: the later day wins with the longer longest; a missing side gives the other', () => {
  assert.deepEqual(mergeDaily(day('2026-12-04', 2, 8), day('2026-12-05', 3)), day('2026-12-05', 3, 8));
  assert.deepEqual(mergeDaily(day('2026-12-05', 3), day('2026-12-04', 2, 8)), day('2026-12-05', 3, 8));
  assert.deepEqual(mergeDaily(null, day('2026-12-04')), day('2026-12-04'));
  assert.deepEqual(mergeDaily(day('2026-12-04'), 'junk'), day('2026-12-04'));
  assert.equal(mergeDaily(undefined, undefined), null);
});
