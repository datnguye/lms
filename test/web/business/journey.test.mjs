import assert from 'node:assert/strict';
import { test } from 'node:test';
import { journeySteps } from '../../../src/web/business/journey.js';

const OLD = { id: 'old', effective: '2025-06-01', questions: 30, minutes: 20, passMark: 27, criticalFails: true };
const NEXT = { id: 'new', effective: '2027-03-01', questions: 50, minutes: 33, passMark: 45, criticalFails: false, draw: [] };
const LATER = { ...NEXT, id: 'later', effective: '2028-01-01', draw: null };
const SIM = { exercises: [{ no: 1 }, { no: 2 }], minutes: 18, start: 100, passMark: 80 };
const MODULE = {
  rules: [OLD, NEXT, LATER],
  journey: { steps: [
    { title: 'Đăng ký', items: [{ label: 'a', text: 'luôn đúng' }, { label: 'b', text: 'tới hết 2026', until: '2026-12-31' }, { label: 'c', text: 'từ 2027', from: '2027-01-01' }, { label: 'd', text: 'luật mới', from: '2027-03-01' }, { label: 'e', text: 'luật cũ', until: '2027-02-28' }, { label: 'f', text: 'luật chưa chọn được', from: '2028-01-01' }] },
    { title: 'Lý thuyết', exam: 'theory', items: [] },
    { title: 'Sa hình', exam: 'sim', items: [] },
  ] },
};
const labels = (step) => step.items.map((item) => (item.soon ? `${item.label}:${item.soon}` : item.label)).join(' ');

for (const [name, rule, today, expected] of [
  ['the current rules hide what the new rules bring and flag other dates', OLD, '2026-12-05', 'a b c:2027-01-01 e f:2028-01-01'],
  ['the new rules chosen early read as of their first day', NEXT, '2026-12-05', 'a c d f:2028-01-01'],
  ['after the change the page moves on by itself', NEXT, '2027-04-01', 'a c d f:2028-01-01'],
]) {
  test(`journey: ${name}`, () => assert.equal(labels(journeySteps(MODULE, rule, SIM, today)[0]), expected));
}

test('exam steps open with what to do and the pass mark, read from the rule sets', () => {
  const [, theory, sim] = journeySteps(MODULE, OLD, SIM, '2026-12-05');
  assert.deepEqual(theory.items.map((item) => item.text), ['30 câu trắc nghiệm trong 20 phút.', 'Đúng từ 27/30 câu. Sai câu điểm liệt là trượt, dù đủ điểm.']);
  assert.deepEqual(sim.items.map((item) => item.text), ['Lái 2 bài liên hoàn trong 18 phút. Xe tự chấm, bắt đầu 100 điểm.', 'Còn từ 80/100 điểm.']);
  assert.equal(journeySteps(MODULE, NEXT, SIM, '2026-12-05')[1].items[1].text, 'Đúng từ 45/50 câu, không còn câu điểm liệt.');
  assert.equal(journeySteps({ ...MODULE, course: { kind: 'motorbike' } }, OLD, SIM, '2026-12-05')[2].items[0].text, 'Lái 2 bài liên hoàn trong 18 phút. Sát hạch viên chấm cùng thiết bị, bắt đầu 100 điểm.');
});
