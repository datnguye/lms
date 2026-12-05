import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stageLeft, stagesOf } from '../../../src/web/business/stages.js';

const bank = (parts) => parts.flatMap(({ count, ...rest }) => Array.from({ length: count }, () => rest)).map((q, i) => ({ critical: false, ...q, id: i + 1 }));
const MODULE = {
  chapters: [{ id: 1, short: 'Quy tắc' }, { id: 2, short: 'Biển báo', groups: [{ id: 'no', short: 'Cấm' }, { id: 'go', short: 'Chỉ dẫn' }, { id: 'none', short: 'Trống' }] }],
  questions: bank([{ chapter: 1, count: 45 }, { chapter: 1, critical: true, count: 3 }, { chapter: 2, group: 'no', count: 21 }, { chapter: 2, group: 'go', count: 2 }]),
};
const reportOf = (learned, lastAt = []) => ({ learned: new Set(learned), lastAt: new Map(lastAt) });

test('stages go critical first, then each chapter or group, split evenly and numbered through the module', () => {
  assert.deepEqual(stagesOf(MODULE).map(({ ids, ...stage }) => [stage.no, stage.name, stage.part, stage.parts, stage.critical, stage.opening, ids.length]), [
    [1, 'Câu điểm liệt', 1, 1, true, true, 3],
    [2, 'Quy tắc', 1, 2, false, true, 23],
    [3, 'Quy tắc', 2, 2, false, true, 22],
    [4, 'Biển báo: Cấm', 1, 1, false, false, 21],
    [5, 'Biển báo: Chỉ dẫn', 1, 1, false, false, 2],
  ]);
});

test('every question is in exactly one stage', () => {
  assert.deepEqual(stagesOf(MODULE).flatMap((stage) => stage.ids).sort((a, b) => a - b), MODULE.questions.map((q) => q.id));
});

test('a module with no critical questions starts with its first chapter', () => {
  assert.equal(stagesOf({ ...MODULE, questions: MODULE.questions.filter((q) => !q.critical) })[0].name, 'Quy tắc');
});

test('what is left leaves out learned questions and asks missed ones last, the oldest first', () => {
  const stage = { ids: [1, 2, 3, 4, 5] };
  assert.deepEqual(stageLeft(stage, reportOf([2], [[1, 20], [3, 10], [2, 5]])), [4, 5, 3, 1]);
  assert.deepEqual(stageLeft(stage, reportOf([1, 2, 3, 4, 5])), []);
});
