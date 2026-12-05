import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { NO_CLASSES } from '../../../src/web/business/classes.js';
import { buildCatalog, courseProblems, moduleProblems, ownQuestions, voiceCatalogue } from '../../../src/web/business/catalog.js';
import { DATA, dataIds, fixtureSimModule, readData, realSimModule } from '../../helpers.mjs';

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

const GROUPED = { ...MODULE, chapters: [{ id: 1, name: 'C1', groups: [{ id: 'no', short: 'Cấm', name: 'Biển cấm' }] }] };
const grouped = QUESTIONS.map((q) => ({ ...q, group: 'no' }));
const STEP = { title: 'Đăng ký', summary: 'Nộp đơn', source: 'Luật', items: [{ label: 'Tuổi', text: '18', from: '2027-01-01' }] };
const withJourney = (patch) => ({ ...MODULE, journey: { checked: '2026-12-05', steps: [STEP], ...patch } });

for (const [name, module, questions] of [
  ['sign groups', GROUPED, grouped],
  ['an explanation with no tip or source', MODULE, withQuestion(0, { explain: { why: 'vì', tip: null, source: null } })],
  ['a journey', withJourney({}), QUESTIONS],
  ['a journey with a timeline', withJourney({ timeline: [{ label: 'Khai giảng', text: 'Ngày đầu' }, { label: 'Thi', span: 'Ít nhất 7 ngày', text: 'Ngày thi' }] }), QUESTIONS],
  ['a provisional draw over every question of a chapter', withRule({ criticalFails: false, provisional: true, draw: [{ chapter: 1, count: 2 }] }), QUESTIONS],
]) {
  test(`moduleProblems accepts ${name}`, () => assert.deepEqual(moduleProblems(module, questions, IMAGES), []));
}

for (const [name, module, questions, fragment] of [
  ['groups that are not a list', { ...MODULE, chapters: [{ id: 1, groups: {} }] }, QUESTIONS, 'groups cần'],
  ['a group that is null', { ...MODULE, chapters: [{ id: 1, groups: [null] }] }, QUESTIONS, 'groups cần'],
  ['a question with no group in a grouped chapter', GROUPED, QUESTIONS, 'group undefined'],
  ['a group in a chapter without groups', MODULE, withQuestion(0, { group: 'no' }), 'group no'],
  ['an explanation without why', MODULE, withQuestion(0, { explain: { tip: null, source: null } }), 'explain'],
  ['an explanation that is null', MODULE, withQuestion(0, { explain: null }), 'explain'],
  ['an explanation with a bad tip', MODULE, withQuestion(0, { explain: { why: 'vì', tip: 3, source: null } }), 'explain'],
  ['a journey with no check date', withJourney({ checked: 'hôm nay' }), QUESTIONS, 'lộ trình'],
  ['a journey with no steps', withJourney({ steps: [] }), QUESTIONS, 'lộ trình'],
  ['a timeline of one milestone', withJourney({ timeline: [{ label: 'Thi', text: 'Ngày thi' }] }), QUESTIONS, 'timeline'],
  ['a timeline that is not a list', withJourney({ timeline: {} }), QUESTIONS, 'timeline'],
  ['a milestone with no text', withJourney({ timeline: [{ label: 'A', text: 'a' }, { label: 'B' }] }), QUESTIONS, 'timeline'],
  ['a milestone whose span is not text', withJourney({ timeline: [{ label: 'A', text: 'a' }, { label: 'B', text: 'b', span: 7 }] }), QUESTIONS, 'timeline'],
  ['a journey whose steps are not a list', withJourney({ steps: null }), QUESTIONS, 'lộ trình'],
  ['a journey item with a bad date', withJourney({ steps: [{ ...STEP, items: [{ label: 'a', text: 'b', until: 'mai' }] }] }), QUESTIONS, 'lộ trình'],
  ['a journey step about an unknown exam', withJourney({ steps: [{ ...STEP, exam: 'road' }] }), QUESTIONS, 'lộ trình'],
  ['a sa hình step with no simulator', withJourney({ steps: [{ ...STEP, exam: 'sim' }] }), QUESTIONS, 'simulator'],
]) {
  test(`moduleProblems: ${name}`, () => assert.ok(moduleProblems(module, questions, IMAGES).some((p) => p.includes(fragment))));
}

test('every critical question of lms-data is explained, and a1 repeats what b says', { skip: !dataIds.length }, () => {
  const bank = readData('b', 'questions.json');
  const a1 = readData('a1', 'questions.json');
  for (const id of dataIds) {
    const module = readData(id, 'module.json');
    assert.deepEqual(ownQuestions(module, readData(module.bank ?? id, 'questions.json')).filter((q) => q.critical && !q.explain).map((q) => q.id), [], id);
  }
  for (const q of a1) assert.deepEqual([q.group, q.explain], [bank[q.source600 - 1].group, bank[q.source600 - 1].explain], `a1 câu ${q.id}`);
});

const BANK = [...QUESTIONS, { id: 3, chapter: 1, text: 'c', options: ['x', 'y'], answer: 2, critical: true, image: null }];

test('a module reading a bank keeps its pool and its own critical questions', () => {
  assert.deepEqual(ownQuestions({ pool: [1, 3], critical: [3] }, BANK).map((q) => [q.id, q.critical]), [[1, false], [3, true]]);
  assert.equal(ownQuestions({}, BANK), BANK);
  assert.deepEqual(moduleProblems({ ...MODULE, bank: 'b', pool: [2, 3], critical: [3] }, BANK, IMAGES), []);
});

for (const [name, patch, fragment] of [
  ['a bank that is not an id', { bank: 3 }, 'bank phải'],
  ['a bank that is not a slug', { bank: '../x' }, 'bank phải'],
  ['an empty pool', { pool: [] }, 'pool và critical'],
  ['critical ids that are not numbers', { critical: ['1'] }, 'pool và critical'],
  ['a pool question the bank lacks', { pool: [1, 9] }, 'pool có câu 9'],
  ['a critical question outside the pool', { pool: [2, 3], critical: [1] }, 'critical có câu 1'],
]) {
  test(`moduleProblems refuses ${name}`, () => assert.ok(moduleProblems({ ...MODULE, ...patch }, BANK, IMAGES).some((p) => p.includes(fragment))));
}

test('a draw step may take one question from two chapters together', () => {
  const two = { ...MODULE, chapters: [{ id: 1, name: 'C1' }, { id: 2, name: 'C2' }] };
  const bank = [...QUESTIONS, { id: 3, chapter: 2, text: 'c', options: ['x', 'y'], answer: 1, critical: false, image: null }];
  const rule = (count) => ({ ...RULE, questions: count + 1, passMark: 1, draw: [{ from: 'critical', count: 1 }, { chapter: [1, 2], count }] });
  assert.deepEqual(moduleProblems({ ...two, rules: [rule(2)] }, bank, IMAGES), []);
  assert.ok(moduleProblems({ ...two, rules: [rule(3)] }, bank, IMAGES).some((p) => p.includes('chương 1 và 2, nhưng chỉ có 2')));
});

test('a rule set with no published draw is allowed', () => {
  assert.deepEqual(moduleProblems(withRule({ draw: null, questions: 50, passMark: 45 }), QUESTIONS, IMAGES), []);
});

test('the browser skips the image check when it cannot list images', () => {
  assert.deepEqual(moduleProblems(MODULE, QUESTIONS, null), []);
});

test('the lms-data checkout is present (set LMS_DATA or clone it beside this repo)', { skip: !process.env.CI && !dataIds.length }, () => assert.ok(dataIds.length));
for (const id of dataIds) {
  test(`lms-data/${id} is well-formed`, () => {
    const module = readData(id, 'module.json');
    const bank = module.bank ?? id;
    assert.equal(readData(bank, 'module.json').bank, undefined, 'a bank reads no other bank');
    const course = module.simulator ? readData(id, module.simulator.course) : null;
    assert.deepEqual(moduleProblems(module, readData(bank, 'questions.json'), fs.readdirSync(path.join(DATA, bank, 'images')), course), []);
  });
}

const SIM = realSimModule();
const sim = { skip: !SIM };
const simProblems = (change) => {
  const module = fixtureSimModule();
  change(module, module.simulator, module.simulator.rules[0], module.course, (no) => module.course.exercises.find((e) => e.no === no));
  return moduleProblems(module, module.questions, null, module.course);
};
const fault = (rule, no, index = 0) => rule.exercises[no - 1].faults[index];

for (const [name, change, fragment] of [
  ['no simulator rule sets', (m, s) => { s.rules = []; }, 'không có bộ luật sa hình'],
  ['a car step tied to a rule set', (m, s, r, c) => { c.exercises[0].lesson.steps[0].rule = 'tt12-2025'; }, 'sân ô tô không có bước theo bộ luật'],
  ['a car question tied to a rule set', (m, s, r, c) => { c.rehearsal[0].rule = 'tt12-2025'; }, 'sân ô tô không có câu diễn tập theo bộ luật'],
  ['a rule set with no theory twin', (m, s, r) => { r.effective = '2025-01-01'; }, 'cùng id và effective'],
  ['rule sets out of order', (m, s) => { s.rules[1].effective = '2025-06-01'; m.rules[1].effective = '2025-06-01'; }, 'tăng dần'],
  ['no minutes', (m, s, r) => { r.minutes = 0; }, 'minutes'],
  ['pass mark above the start', (m, s, r) => { r.passMark = 101; }, 'passMark'],
  ['no stop tolerance', (m, s, r) => { r.stopTolerance = {}; }, 'stopTolerance'],
  ['a stop tolerance for an unknown exercise', (m, s, r) => { r.stopTolerance.ghost = 500; }, 'khóa ghost'],
  ['unknown amber rule', (m, s, r) => { r.amber = 'maybe'; }, 'amber'],
  ['ten exercises', (m, s, r) => { r.exercises.pop(); }, 'cần 11 bài'],
  ['duplicate fault ids', (m, s, r) => { fault(r, 2, 1).id = fault(r, 2, 0).id; }, 'duy nhất'],
  ['a fault without text', (m, s, r) => { fault(r, 1).text = ''; }, 'thiếu text'],
  ['an unknown every', (m, s, r) => { r.general[0].every = '7s'; }, 'every 7s'],
  ['zero points', (m, s, r) => { fault(r, 1).points = 0; }, 'points'],
  ['a limit with no known unit', (m, s, r) => { fault(r, 3, 0).limit = { cm: 50 }; }, 'limit'],
  ['no speed limit', (m, s, r) => { r.speedLimit = 0; }, 'speedLimit'],
  ['an exempt that is not a list of exercises', (m, s, r) => { r.general[0].exempt = ['<b>']; }, 'exempt'],
  ['an exempt exercise 12', (m, s, r) => { fault(r, 1).exempt = [12]; }, 'exempt'],
  ['automatic that is not a table', (m, s, r) => { r.automatic = null; }, 'automatic phải là bảng'],
  ['no path', (m, s, r, c) => { delete c.path; }, 'path cần segments'],
  ['trajectories that are a list', (m, s, r, c) => { c.path.trajectories = []; }, 'path cần segments'],
  ['no rehearsal', (m, s, r, c) => { c.rehearsal = {}; }, 'rehearsal phải là danh sách'],
  ['a view that is not a box', (m, s, r, c, e) => { e(2).view = [1, 2]; }, 'bài 2: view'],
  ['a lesson without steps', (m, s, r, c, e) => { e(2).lesson.steps = []; }, 'bài 2: lesson cần goal'],
  ['no lesson', (m, s, r, c, e) => { delete e(3).lesson; }, 'bài 3: lesson cần goal'],
  ['a step without a position', (m, s, r, c, e) => { delete e(1).lesson.steps[0].at; }, 'bài 1, bước 1: cần text và at'],
  ['a step at an unknown place', (m, s, r, c, e) => { e(1).lesson.steps[0].at = 'start'; }, 'bài 1, bước 1: cần text và at'],
  ['a step on a segment the path lacks', (m, s, r, c, e) => { e(1).lesson.steps[0].at = { segment: 9 }; }, 'bài 1, bước 1: cần text và at'],
  ['a step past its segment', (m, s, r, c, e) => { e(1).lesson.steps[0].at = { segment: 0, frac: 2 }; }, 'bài 1, bước 1: cần text và at'],
  ['a step back by half a pose', (m, s, r, c, e) => { e(1).lesson.steps[0].at = { segment: 0, back: 0.5 }; }, 'bài 1, bước 1: cần text và at'],
  ['a step text that is not words', (m, s, r, c, e) => { e(1).lesson.steps[0].text = 5; }, 'bài 1, bước 1: cần text và at'],
  ['an automatic text that is not words', (m, s, r, c, e) => { e(1).lesson.steps[0].auto = 5; }, 'bài 1, bước 1: auto phải là chữ'],
  ['a mark that is not a point', (m, s, r, c, e) => { e(1).lesson.steps[0].mark = [1]; }, 'bài 1, bước 1: mark phải là một điểm'],
  ['a trap without its fix', (m, s, r, c, e) => { e(1).lesson.traps = [['Sai']]; }, 'bài 1: lesson cần goal'],
  ['a lesson with manual steps only', (m, s, r, c, e) => { e(2).lesson.steps[0].manual = true; }, 'bài 2: không có bước nào với số tự động'],
  ['a step with an unknown sound', (m, s, r, c, e) => { e(1).lesson.steps[0].sound = 'horn'; }, 'sound phải là chime hoặc tut'],
  ['a step saying an unknown line', (m, s, r, c, e) => { e(1).lesson.steps[0].say = 'hello'; }, 'say hello'],
  ['a step with an amber light', (m, s, r, c, e) => { e(5).lesson.steps[0].light = 'amber'; }, 'light phải là red hoặc green'],
  ['a question for exercise 12', (m, s, r, c) => { c.rehearsal[1].no = 12; }, 'câu diễn tập 2: cần no'],
  ['a question at an unknown place', (m, s, r, c) => { c.rehearsal[1].at = [1]; }, 'câu diễn tập 2: at không phải'],
  ['an automatic why that is not words', (m, s, r, c) => { c.rehearsal[1].whyAuto = 5; }, 'câu diễn tập 2: whyAuto phải là chữ'],
  ['an automatic option that is not words', (m, s, r, c) => { c.rehearsal[1].options[0].auto = 5; }, 'câu diễn tập 2: lựa chọn thiếu text'],
  ['a question hearing an unknown line', (m, s, r, c) => { c.rehearsal[1].hear = 'horn'; }, 'hear horn'],
  ['a question with one option', (m, s, r, c) => { c.rehearsal[1].options.pop(); }, 'cần 2 hoặc 3 lựa chọn'],
  ['a question with two right options', (m, s, r, c) => { c.rehearsal[1].options[1].fault = null; }, 'đúng một lựa chọn'],
  ['an option without text', (m, s, r, c) => { c.rehearsal[1].options[0].text = ''; }, 'lựa chọn thiếu text'],
  ['a fault only one rule set has', (m, s, r, c) => { c.rehearsal[1].options[1].fault = 'signalTurn'; }, 'lỗi signalTurn không có ở bài 2 hay lỗi chung của tt12-2025, tt108-2026'],
  ['an exercise without a question', (m, s, r, c) => { c.rehearsal = c.rehearsal.filter((q) => q.no !== 6); }, 'bài 6 chưa có câu diễn tập'],
  ['an exam day without its lists', (m) => { m.day = { order: [], bring: 'x' }; }, 'ngày thi: day cần'],
  ['an exam day without its note', (m) => { delete m.day.note; }, 'ngày thi: day cần note'],
  ['a missing name the examiner reads', (m, s) => { delete s.voice.names[7]; }, 'voice.names thiếu bài 7'],
  ['a voice fault that is not a fault', (m, s) => { s.voice.faults.ghost = 'line'; }, 'lỗi ghost'],
  ['a voice fault with an unknown clip', (m, s) => { s.voice.faults.line = 'ghost'; }, 'khóa câu ghost'],
  ['a welcome without the car number', (m, s) => { s.voice.welcome = 'Xin chào.'; }, '{number}'],
  ['ten course exercises', (m, s, r, c) => { c.exercises.pop(); }, 'sân: cần 11 bài'],
  ['an order that does not end with 11', (m, s, r, c) => { c.order.reverse(); }, 'hoán vị'],
  ['an order that is not a permutation', (m, s, r, c) => { c.order[1] = 3; }, 'hoán vị'],
  ['an open route', (m, s, r, c) => { c.route = 'M0 0 H10'; }, 'liền một vòng'],
  ['a narrow lane', (m, s, r, c) => { c.lanes.width = 3.5; }, 'từ 3,5 m'],
  ['two hazard places on a type 2 course', (m, s, r, c) => { c.hazards.pop(); }, 'cần 3 vị trí'],
  ['an unknown sign kind', (m, s, r, c) => { c.signs[0].kind = 'moose'; }, 'biển moose'],
  ['a sign for exercise 12', (m, s, r, c) => { c.signs[0].no = 12; }, 'bài 12'],
  ['a missing required sign', (m, s, r, c) => { c.signs = c.signs.filter((x) => x.kind !== 'signals'); }, 'thiếu biển signals'],
  ['a short wheel track', (m, s, r, c, e) => { e(4).lines.track[0][1] += 1; }, 'vệt bánh xe dài'],
  ['a wide wheel track', (m, s, r, c, e) => { e(4).lines.track[1][0] += 0.1; e(4).lines.track[1][2] += 0.1; }, 'vệt bánh xe rộng'],
  ['a short right-angle jog', (m, s, r, c, e) => { e(4).corners[1][0] += 1; }, 'vuông góc dài'],
  ['a wide right-angle lane', (m, s, r, c) => { c.lanes.width = 4.5; }, 'vuông góc rộng'],
  ['a narrow reverse bay', (m, s, r, c, e) => { e(7).bays[0][2] -= 0.5; }, 'ghép dọc rộng'],
  ['a short reverse bay', (m, s, r, c, e) => { e(7).bays[0][3] -= 1; }, 'ghép dọc dài'],
  ['a shallow backup area', (m, s, r, c, e) => { e(7).backup[1] = 18; }, 'khoảng lùi'],
  ['a shallow parallel bay', (m, s, r, c, e) => { e(8).bays[0][3] -= 0.5; }, 'ghép ngang sâu'],
  ['a short parallel bay', (m, s, r, c, e) => { e(8).bays[0][2] -= 1; }, 'ghép ngang dài'],
  ['an exam bay that does not exist', (m, s, r, c, e) => { e(8).examBay = 5; }, 'examBay 5'],
  ['a 12% slope', (m, s, r, c, e) => { e(3).slope.grade = 0.12; }, '10%'],
  ['a short slope', (m, s, r, c, e) => { e(3).slope.up = 12; }, 'dài 15 m'],
  ['a stop line near the foot of the slope', (m, s, r, c, e) => { e(3).slope.foot = [53, 118]; }, 'chân dốc'],
  ['a stop line near the rails', (m, s, r, c, e) => { e(9).rails[0][1] = 40; e(9).rails[0][3] = 40; }, 'cách ray'],
  ['a short gear-change straight', (m, s, r, c, e) => { e(10).straight[2] = 40; }, 'thẳng từ 100 m'],
  ['a gear-up sign too early', (m, s, r, c) => { c.signs.find((x) => x.kind === 'gearUp').x = 113; }, 'ba biển đổi số'],
  ['gear signs too far apart', (m, s, r, c) => { c.signs.find((x) => x.kind === 'gearDown').x = 80; }, 'ba biển đổi số'],
  ['the last gear sign too far', (m, s, r, c) => { c.signs.find((x) => x.kind === 'gearEnd').x = 50; }, 'ba biển đổi số'],
  ['no gear-end sign', (m, s, r, c) => { c.signs = c.signs.filter((x) => x.kind !== 'gearEnd'); }, 'ba biển đổi số'],
]) {
  test(`simulator and course checks: ${name}`, () => {
    const found = simProblems(change);
    assert.ok(found.some((p) => p.includes(fragment)), found.join('\n'));
  });
}

test('the fixture module is well-formed, with or without an exam day', () => {
  const module = fixtureSimModule();
  assert.deepEqual(moduleProblems(module, module.questions, null, module.course), []);
  assert.deepEqual(moduleProblems({ ...module, day: null }, module.questions, null, module.course), []);
});

test('a module whose data has the wrong shape is refused with the reason, the others stay', () => {
  const broken = fixtureSimModule();
  broken.simulator.rules[0].exercises = null;
  const { modules, refused } = buildCatalog({ classes: NO_CLASSES, entries: [{ id: 'broken', module: broken, questions: broken.questions, course: broken.course }, { id: 'a', module: MODULE, questions: QUESTIONS }] });
  assert.deepEqual(modules.map((m) => m.id), ['a']);
  assert.match(refused[0].problems[0], /^dữ liệu sai cấu trúc: /);
});

test('buildCatalog rethrows what is not a shape error', () => {
  const module = { ...MODULE, get rules() { throw new RangeError('boom'); } };
  assert.throws(() => buildCatalog({ classes: NO_CLASSES, entries: [{ id: 'x', module, questions: QUESTIONS }] }), RangeError);
});

test('courseProblems accepts the real course and the voice catalogue lists every line once', sim, () => {
  assert.deepEqual(courseProblems(SIM.course), []);
  const ids = voiceCatalogue(SIM.simulator, SIM.course.car).map((clip) => clip.id);
  assert.deepEqual(ids, ['welcome', 'start', ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((no) => `next-${no}`), 'fault-line', 'fault-stopShort', 'fault-timeout30', 'fault-speedChange', 'pass', 'fail']);
  assert.match(voiceCatalogue(SIM.simulator, SIM.course.car)[0].text, /^Xe số 17,/);
});

test('buildCatalog sorts usable modules and refuses broken or unreadable ones with reasons', () => {
  const second = { ...MODULE, order: 2 };
  const { modules, refused } = buildCatalog({ classes: NO_CLASSES, entries: [
    { id: 'b', module: second, questions: QUESTIONS },
    { id: 'a', module: MODULE, questions: QUESTIONS },
    { id: 'broken', module: MODULE, questions: withQuestion(0, { answer: 9 }) },
    { id: 'gone', error: 'x/module.json: HTTP 404' },
  ] });
  assert.deepEqual(modules.map((m) => m.id), ['a', 'b']);
  assert.equal(modules[0].questions, QUESTIONS);
  assert.equal(modules[0].course, null);
  assert.deepEqual(refused.map((m) => m.id), ['broken', 'gone']);
  assert.deepEqual(refused[1].problems, ['x/module.json: HTTP 404']);
});

for (const [name, module, questions] of [
  ['a new module.json with an old questions.json', GROUPED, QUESTIONS],
  ['an old module.json with a new questions.json', MODULE, grouped],
]) {
  test(`buildCatalog takes ${name}, without the groups`, () => {
    const { modules, refused } = buildCatalog({ classes: NO_CLASSES, entries: [{ id: 'a', module, questions }] });
    assert.deepEqual(refused, []);
    assert.equal(modules[0].chapters[0].groups, undefined);
  });
}

test('badly shaped groups refuse their own module only', () => {
  const bad = { ...MODULE, chapters: [{ id: 1, groups: {} }] };
  const { modules, refused } = buildCatalog({ classes: NO_CLASSES, entries: [{ id: 'bad', module: bad, questions: QUESTIONS }, { id: 'a', module: MODULE, questions: QUESTIONS }] });
  assert.deepEqual([modules.map((m) => m.id), refused.map((m) => m.id)], [['a'], ['bad']]);
});

test('buildCatalog keeps groups every question matches', () => {
  assert.deepEqual(buildCatalog({ classes: NO_CLASSES, entries: [{ id: 'a', module: GROUPED, questions: grouped }] }).modules[0].chapters, GROUPED.chapters);
});

test('buildCatalog keeps the licence classes, and without them says why', () => {
  const classes = { groups: [{ id: 'car', name: 'Ô tô con' }], classes: [{ id: 'b', name: 'B', group: 'car', covers: 'Ô tô', age: 18, old: [] }] };
  assert.equal(buildCatalog({ classes, entries: [] }).classes, classes);
  const { classes: none, refused } = buildCatalog({ classes: { error: 'HTTP 404' }, entries: [] });
  assert.equal(none, NO_CLASSES);
  assert.deepEqual(refused, [{ id: 'classes.json', problems: ['HTTP 404'] }]);
});

test('buildCatalog keeps the course of a module with a simulator', () => {
  const module = fixtureSimModule();
  const { modules, refused } = buildCatalog({ classes: NO_CLASSES, entries: [{ id: 'fx', module, questions: module.questions, course: module.course }] });
  assert.deepEqual(refused, []);
  assert.equal(modules[0].course, module.course);
});

test('the voice catalogue lists every line once, the welcome with the car number', () => {
  const module = fixtureSimModule();
  const clips = voiceCatalogue(module.simulator, module.course.car);
  assert.equal(new Set(clips.map((clip) => clip.id)).size, clips.length);
  assert.deepEqual([clips[0].id, clips.at(-1).id], ['welcome', 'fail']);
  assert.match(clips[0].text, /^Xe số 17,/);
});
