import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { buildCatalog, moduleProblems } from '../../../src/web/business/catalog.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const RULE = { id: 'r1', effective: '2025-06-01', questions: 2, minutes: 20, passMark: 2, criticalFails: true, draw: [{ from: 'critical', count: 1 }, { chapter: 1, count: 1 }] };
const MODULE = { order: 1, name: 'M', chapters: [{ id: 1, name: 'C1' }], rules: [RULE] };
const QUESTIONS = [
  { id: 1, chapter: 1, text: 'a', options: ['x', 'y'], answer: 1, critical: true, image: null },
  { id: 2, chapter: 1, text: 'b', options: ['x', 'y', 'z'], answer: 3, critical: false, image: '002.webp' },
];
const IMAGES = ['002.webp'];
const withRule = (patch) => ({ ...MODULE, rules: [{ ...RULE, ...patch }] });
const withQuestion = (i, patch) => QUESTIONS.map((q, j) => (j === i ? { ...q, ...patch } : q));

test('a well-formed module has no problems', () => assert.deepEqual(moduleProblems(MODULE, QUESTIONS, IMAGES), []));

for (const [name, module, questions, images, fragment] of [
  ['ids not 1..n', MODULE, withQuestion(1, { id: 3 }), IMAGES, 'liên tục từ 1'],
  ['one option', MODULE, withQuestion(0, { options: ['x'] }), IMAGES, '2 đến 4 đáp án'],
  ['answer outside options', MODULE, withQuestion(0, { answer: 3 }), IMAGES, 'answer 3'],
  ['answer zero', MODULE, withQuestion(0, { answer: 0 }), IMAGES, 'answer 0'],
  ['answer not a number', MODULE, withQuestion(0, { answer: '1' }), IMAGES, 'answer 1'],
  ['five options', MODULE, withQuestion(0, { options: ['a', 'b', 'c', 'd', 'e'] }), IMAGES, '2 đến 4 đáp án'],
  ['unknown chapter', MODULE, withQuestion(0, { chapter: 9 }), IMAGES, 'chương 9'],
  ['missing image', MODULE, QUESTIONS, [], '002.webp'],
  ['không có bộ luật', { ...MODULE, rules: [] }, QUESTIONS, IMAGES, 'không có bộ luật'],
  ['duplicate rule ids', { ...MODULE, rules: [RULE, { ...RULE, effective: '2026-01-01' }] }, QUESTIONS, IMAGES, 'duy nhất'],
  ['dates not ascending', { ...MODULE, rules: [RULE, { ...RULE, id: 'r2', effective: '2025-06-01' }] }, QUESTIONS, IMAGES, 'tăng dần'],
  ['bad date', withRule({ effective: '1/6/2025' }), QUESTIONS, IMAGES, 'YYYY-MM-DD'],
  ['draw does not add up', withRule({ questions: 3 }), QUESTIONS, IMAGES, 'cộng lại 2'],
  ['pool too small', withRule({ draw: [{ from: 'critical', count: 1 }, { chapter: 1, count: 2 }], questions: 3, passMark: 2 }), QUESTIONS, IMAGES, 'chỉ có 1'],
  ['critical pool too small', withRule({ draw: [{ from: 'critical', count: 2 }], questions: 2 }), QUESTIONS, IMAGES, 'câu điểm liệt, nhưng chỉ có 1'],
  ['critical draw without criticalFails', withRule({ criticalFails: false }), QUESTIONS, IMAGES, 'criticalFails'],
  ['pass mark above questions', withRule({ passMark: 3 }), QUESTIONS, IMAGES, 'passMark'],
  ['no minutes', withRule({ minutes: 0 }), QUESTIONS, IMAGES, 'minutes'],
]) {
  test(`moduleProblems: ${name}`, () => {
    const found = moduleProblems(module, questions, images);
    assert.ok(found.some((p) => p.includes(fragment)), found.join('\n'));
  });
}

test('a rule set with no published draw is allowed', () => {
  assert.deepEqual(moduleProblems(withRule({ draw: null, questions: 50, passMark: 45 }), QUESTIONS, IMAGES), []);
});

test('the browser skips the image check when it cannot list images', () => {
  assert.deepEqual(moduleProblems(MODULE, QUESTIONS, null), []);
});

const DATA = path.resolve(ROOT, process.env.LMS_DATA ?? '../lms-data');
const read = (...parts) => JSON.parse(fs.readFileSync(path.join(DATA, ...parts), 'utf8'));
const ids = fs.existsSync(path.join(DATA, 'index.json')) ? read('index.json') : [];
test('the lms-data checkout is present (set LMS_DATA or clone it beside this repo)', { skip: !process.env.CI && !ids.length }, () => assert.ok(ids.length));
for (const id of ids) {
  test(`lms-data/${id} is well-formed`, () => {
    const images = fs.readdirSync(path.join(DATA, id, 'images'));
    assert.deepEqual(moduleProblems(read(id, 'module.json'), read(id, 'questions.json'), images), []);
  });
}

test('buildCatalog sorts usable modules and refuses broken or unreadable ones with reasons', () => {
  const second = { ...MODULE, order: 2 };
  const { modules, refused } = buildCatalog({ entries: [
    { id: 'b', module: second, questions: QUESTIONS },
    { id: 'a', module: MODULE, questions: QUESTIONS },
    { id: 'broken', module: MODULE, questions: withQuestion(0, { answer: 9 }) },
    { id: 'gone', error: 'x/module.json: HTTP 404' },
  ] });
  assert.deepEqual(modules.map((m) => m.id), ['a', 'b']);
  assert.equal(modules[0].questions, QUESTIONS);
  assert.deepEqual(refused.map((m) => m.id), ['broken', 'gone']);
  assert.deepEqual(refused[1].problems, ['x/module.json: HTTP 404']);
});
