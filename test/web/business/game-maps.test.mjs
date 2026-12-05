import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLEAR_RIGHT, JOURNEY, MAPS, NIGHT_AFTER, clearTarget, findMap, isOpen, mapQuestions, mapsOf, readMaps, recordMapRun } from '../../../src/web/business/game-maps.js';

const SHORTS = ['Quy tắc giao thông', 'Văn hóa, đạo đức', 'Kỹ thuật lái', 'Cấu tạo, sửa chữa', 'Biển báo', 'Thế sa hình'];
const chapters = (shorts) => shorts.map((short, i) => ({ id: i + 1, short, name: short }));
const questions = (perChapter) => perChapter.flatMap((count, i) => Array.from({ length: count }, (_, k) => ({ id: (i + 1) * 100 + k, chapter: i + 1, critical: i === 0 && k < 2 })));
const B = { chapters: chapters(SHORTS), questions: questions([30, 5, 6, 7, 40, 25]) };
const A1 = { chapters: chapters(SHORTS.filter((s) => !s.startsWith('Cấu tạo'))), questions: questions([30, 5, 6, 40, 25]) };
const NO_CRITICAL = { ...B, questions: B.questions.map((q) => ({ ...q, critical: false })) };

test('the catalogue: eight maps, Phố cổ first as Hành trình, unique ids', () => {
  assert.equal(MAPS.length, 8);
  assert.equal(MAPS[0].id, JOURNEY);
  assert.equal(new Set(MAPS.map((m) => m.id)).size, 8);
});

test('mapsOf b: every chapter on its own map, Hành trình over all, Cao tốc đêm over the critical questions', () => {
  assert.deepEqual(mapsOf(B).map(({ id, chapters: ids, count, critical }) => [id, ids, count, critical]), [
    ['pho-co', [1, 2, 3, 4, 5, 6], 113, false],
    ['nga-tu', [1], 30, false],
    ['lang-que', [2], 5, false],
    ['deo-nui', [3], 6, false],
    ['gara', [4], 7, false],
    ['dai-lo', [5], 40, false],
    ['san-tap', [6], 25, false],
    ['cao-toc', [1, 2, 3, 4, 5, 6], 2, true],
  ]);
  assert.deepEqual(mapsOf(B)[1], { id: 'nga-tu', name: 'Ngã tư thành phố', topic: 'Quy tắc giao thông', chapters: [1], critical: false, count: 30, target: 20 });
});

test('mapsOf leaves out a map without questions: a1 has no Gara, no critical questions means no Cao tốc đêm', () => {
  assert.ok(!mapsOf(A1).some((m) => m.id === 'gara'));
  assert.deepEqual(mapsOf(A1).find((m) => m.id === 'dai-lo').chapters, [4]);
  assert.ok(!mapsOf(NO_CRITICAL).some((m) => m.id === 'cao-toc'));
});

for (const [count, target] of [[1, 1], [5, 4], [10, 8], [25, 20], [600, CLEAR_RIGHT]]) {
  test(`clearTarget(${count}) is ${target}`, () => assert.equal(clearTarget(count), target));
}

test('findMap: the map, or null for a stale id', () => {
  assert.equal(findMap(B, 'gara').count, 7);
  assert.equal(findMap(A1, 'gara'), null);
  assert.equal(findMap(B, 'nope'), null);
});

test('mapQuestions: the chapter, all, or the critical ones', () => {
  assert.ok(mapQuestions(B, findMap(B, 'dai-lo')).every((q) => q.chapter === 5));
  assert.equal(mapQuestions(B, findMap(B, JOURNEY)).length, B.questions.length);
  assert.deepEqual(mapQuestions(B, findMap(B, 'cao-toc')).map((q) => q.id), [100, 101]);
});

const cleared = (ids) => Object.fromEntries(ids.map((id) => [id, { best: 1, cleared: true }]));

for (const [name, record, open] of [
  ['nothing cleared', {}, false],
  ['two cleared', cleared(['nga-tu', 'gara']), false],
  ['played but not cleared does not count', { ...cleared(['nga-tu', 'gara']), 'dai-lo': { best: 9, cleared: false } }, false],
  ['Cao tốc đêm itself does not count', cleared(['nga-tu', 'gara', 'cao-toc']), false],
  [`${NIGHT_AFTER} cleared`, cleared(['nga-tu', 'gara', JOURNEY]), true],
]) {
  test(`isOpen Cao tốc đêm: ${name}`, () => assert.equal(isOpen(findMap(B, 'cao-toc'), record), open));
}

test('isOpen: every other map is open from the start', () => assert.ok(mapsOf(B).filter((m) => !m.critical).every((m) => isOpen(m, {}))));

test('recordMapRun keeps the best score and clears at the target, never un-clears', () => {
  const map = findMap(B, 'lang-que');
  const first = recordMapRun({}, map, { score: 300, right: 3 });
  assert.deepEqual(first, { 'lang-que': { best: 300, cleared: false } });
  const second = recordMapRun(first, map, { score: 200, right: map.target });
  assert.deepEqual(second, { 'lang-que': { best: 300, cleared: true } });
  assert.deepEqual(recordMapRun(second, map, { score: 900, right: 0 }), { 'lang-que': { best: 900, cleared: true } });
  assert.deepEqual(first, { 'lang-que': { best: 300, cleared: false } }, 'the old record is untouched');
});

for (const [name, value, expected] of [
  ['missing', undefined, {}],
  ['an array', [], {}],
  ['a string', 'x', {}],
  ['good entries kept, extra fields dropped', { gara: { best: 5, cleared: true, x: 1 } }, { gara: { best: 5, cleared: true } }],
  ['unknown map dropped', { moon: { best: 5, cleared: true } }, {}],
  ['bad best dropped', { gara: { best: 'a', cleared: true } }, {}],
  ['bad cleared dropped', { gara: { best: 5, cleared: 1 } }, {}],
  ['null entry dropped', { gara: null }, {}],
]) {
  test(`readMaps: ${name}`, () => assert.deepEqual(readMaps(value), expected));
}
