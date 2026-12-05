import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classGroups, classProblems, findClasses } from '../../../src/web/business/classes.js';
import { dataIds, readData } from '../../helpers.mjs';

const LIST = {
  groups: [{ id: 'bike', name: 'Xe máy' }, { id: 'car', name: 'Ô tô con' }, { id: 'truck', name: 'Xe tải' }],
  classes: [
    { id: 'a1', name: 'A1', group: 'bike', covers: 'Mô tô hai bánh', age: 18, old: [] },
    { id: 'a', name: 'A', group: 'bike', covers: 'Mô tô trên 125 cm³', age: 18, old: ['A2'] },
    { id: 'b1', name: 'B1', group: 'bike', covers: 'Mô tô ba bánh', age: 18, old: ['A3'] },
    { id: 'b', name: 'B', group: 'car', covers: 'Ô tô đến 8 chỗ, số tự động', age: 18, old: ['B1', 'B2'], keywords: 'xe con oto 7 chỗ' },
    { id: 'c', name: 'C', group: 'truck', covers: 'Ô tô tải trên 7.500 kg', age: 21, old: [] },
  ],
};
const MODULES = [{ id: 'b', short: 'Hạng B', summary: '' }, { id: 'a1', short: 'Hạng A1', summary: '' }, { id: 'x', short: 'Xe nâng', summary: 'Ngoài danh sách' }];
const shape = (groups) => groups.map((g) => `${g.name}: ${g.cards.map((c) => `${c.title}${c.module ? '' : ' (sắp có)'}`).join(', ')}`);
const CARDS = classGroups(LIST, MODULES, [], []).flatMap((g) => g.cards);

test('classes are grouped by vehicle, learnable when a module has their id, and a module outside the list still shows', () => {
  assert.deepEqual(shape(classGroups(LIST, MODULES, [], [])), ['Xe máy: Hạng A1, Hạng A (sắp có), Hạng B1 (sắp có)', 'Ô tô con: Hạng B', 'Xe tải: Hạng C (sắp có)', 'Khác: Xe nâng']);
});

test('pinned classes move to a group at the top', () => {
  assert.deepEqual(shape(classGroups(LIST, MODULES, ['c', 'b'], [])), ['Đã ghim: Hạng B, Hạng C (sắp có)', 'Xe máy: Hạng A1, Hạng A (sắp có), Hạng B1 (sắp có)', 'Khác: Xe nâng']);
});

test('classes being learnt and not pinned follow the pinned ones as Đang học, once', () => {
  assert.deepEqual(shape(classGroups(LIST, MODULES, ['c'], ['b', 'c'])), ['Đã ghim: Hạng C (sắp có)', 'Đang học: Hạng B', 'Xe máy: Hạng A1, Hạng A (sắp có), Hạng B1 (sắp có)', 'Khác: Xe nâng']);
});

for (const [query, ids, open] of [
  ['', ['a1', 'a', 'b1', 'b', 'c', 'x'], null],
  ['b', ['b1', 'b'], 'b'],
  ['Hạng B', ['b1', 'b'], 'b'],
  ['b1', ['b1', 'b'], 'b1'],
  ['b2', ['b'], 'b'],
  ['a', ['a1', 'a'], 'a'],
  ['xe tai', ['c'], 'c'],
  ['ô tô', ['b', 'c'], 'b'],
  ['TỰ ĐỘNG', ['b'], 'b'],
  ['xe máy', ['a1', 'a', 'b1'], 'a1'],
  ['bằng lái b', ['b1', 'b'], 'b'],
  ['Bằng lái xe B', ['b1', 'b'], 'b'],
  ['bằng lái xe hạng b', ['b1', 'b'], 'b'],
  ['xe b', ['b1', 'b'], 'b'],
  ['giấy phép lái xe hạng b', ['b1', 'b'], 'b'],
  ['gplx b', ['b1', 'b'], 'b'],
  ['bằng lái', ['a1', 'a', 'b1', 'b', 'c', 'x'], null],
  ['bằng lái xe máy', ['a1', 'a', 'b1'], 'a1'],
  ['xe con', ['b'], 'b'],
  ['oto', ['b'], 'b'],
  ['7 chỗ', ['b'], 'b'],
  ['máy bay', [], null],
]) {
  test(`searching "${query}"`, () => {
    const found = findClasses(CARDS, query);
    assert.deepEqual([found.ids, found.open], [ids, open]);
  });
}

test('a malformed class list is reported, a good one is not', () => {
  assert.deepEqual(classProblems(LIST), []);
  assert.deepEqual(classProblems({ error: 'classes.json: HTTP 404' }), ['classes.json: HTTP 404']);
  for (const bad of [null, {}, { ...LIST, groups: [{ id: 'bike' }] }, { ...LIST, classes: [{ ...LIST.classes[0], old: 'A2' }] }, { ...LIST, classes: [{ ...LIST.classes[0], group: 'ghost' }] }, { ...LIST, classes: [{ ...LIST.classes[0], age: '18' }] }, { ...LIST, classes: [null] }]) {
    assert.equal(classProblems(bad).length, 1, JSON.stringify(bad));
  }
});

test('lms-data/classes.json lists the 15 classes of the law', { skip: !dataIds.length }, () => {
  const list = readData('classes.json');
  assert.deepEqual(classProblems(list), []);
  assert.equal(list.classes.length, 15);
});
