import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerRehearsal, fillRule, findFault, lesson, limitText, nextQuestion, optionOrder, rehearsalPassed, rehearsalQuestions, startRehearsal } from '../../../src/web/business/rehearsal.js';
import { fixtureSimModule, realSimModule } from '../../helpers.mjs';

const FX = fixtureSimModule();
const [FX12, FX108] = FX.simulator.rules;

test('limitText and fillRule', () => {
  assert.equal(limitText(30), '30 giây');
  assert.equal(limitText(120), '2 phút');
  const rule = { speedLimit: 24, stopTolerance: { default: 500, crossroads: 1000 } };
  assert.equal(fillRule('{tol} {tol:crossroads} {tol:slope} {speed}', rule), '50 100 50 24');
});

test('a lesson keeps the manual steps for manual and the automatic texts for automatic, with the exercise tolerance', () => {
  const manual = lesson(FX.course, FX12, 1, 'manual');
  assert.deepEqual(manual.steps.map((s) => s.text), ['Thắt dây', 'Vào số 1', 'Đạp côn', 'Qua vạch 5 m']);
  assert.equal(manual.steps[1].say, 'start');
  assert.equal(manual.goal, 'Bài 1, dừng dưới 50 cm');
  assert.deepEqual(manual.traps, [['Sai', 'Tránh']]);
  assert.deepEqual(lesson(FX.course, FX12, 1, 'automatic').steps.map((s) => s.text), ['Thắt dây', 'Cần số D', 'Qua vạch 5 m']);
  assert.equal(lesson(FX.course, FX108, 5, 'manual').steps[0].text, 'Đèn đỏ: dừng dưới 100 cm');
  assert.equal(lesson(FX.course, FX12, 5, 'manual').steps[0].text, 'Đèn đỏ: dừng dưới 50 cm');
});

test('a step tied to a rule set shows only under it, so a later rule\'s step is never a step of the current one', () => {
  const course = { exercises: [{ no: 1, lesson: { goal: 'Đi', look: [], traps: [], steps: [{ text: 'Chờ hiệu lệnh', rule: 'old' }, { text: 'Bật xi nhan', rule: 'new' }, { text: 'Đi' }] } }] };
  const rule = (id) => ({ id, exercises: [{ id: 'eight', no: 1 }] });
  assert.deepEqual(lesson(course, rule('old'), 1, 'manual').steps.map((s) => s.text), ['Chờ hiệu lệnh', 'Đi']);
  assert.deepEqual(lesson(course, rule('new'), 1, 'manual').steps.map((s) => s.text), ['Bật xi nhan', 'Đi']);
});

test('a rehearsal question tied to a rule set is asked only under it', () => {
  const ask = (text, rule) => ({ no: 1, scene: text, why: 'Vì', options: [{ text: 'Đúng', fault: null }], ...(rule ? { rule } : {}) });
  const course = { rehearsal: [ask('Chung'), ask('Mới', 'new')] };
  const rule = (id) => ({ id, general: [], extra: [], exercises: [{ no: 1, faults: [] }] });
  assert.deepEqual(rehearsalQuestions(course, rule('old'), 0, 'manual').map((q) => q.scene), ['Chung']);
  assert.deepEqual(rehearsalQuestions(course, rule('new'), 0, 'manual').map((q) => q.scene), ['Chung', 'Mới']);
});

test('a fault is found in the exercise first, then in the general and extra faults', () => {
  assert.equal(findFault(FX12, 2, 'stopShort').points, 5);
  assert.equal(findFault(FX12, 0, 'hazardBrake').id, 'hazardBrake');
  assert.equal(findFault(FX108, 4, 'signalTurn').id, 'signalTurn');
  assert.equal(findFault(FX12, 4, 'signalTurn'), undefined);
});

test('rehearsal questions filter by exercise and gearbox, resolve faults and fill the rule numbers', () => {
  assert.equal(rehearsalQuestions(FX.course, FX12, 0, 'manual').length, 12);
  assert.equal(rehearsalQuestions(FX.course, FX12, 0, 'automatic').length, 11);
  const [first] = rehearsalQuestions(FX.course, FX12, 1, 'automatic');
  assert.equal(first.options[0].text, 'Nhả phanh');
  assert.equal(first.why, 'Vì số tự động');
  assert.equal(first.options[1].fault.points, null);
  const [manual] = rehearsalQuestions(FX.course, FX12, 1, 'manual');
  assert.equal(manual.options[0].text, 'Nhả côn');
  assert.equal(manual.why, 'Vì {speed}'.replace('{speed}', '24'));
  assert.equal(manual.options[0].fault, null);
});

test('six draws give the six orders of three options and both orders of two', () => {
  const orders = (count) => new Set(Array.from({ length: 6 }, (_, draw) => optionOrder(draw, count).join('')));
  assert.deepEqual([...orders(3)].sort(), ['012', '021', '102', '120', '201', '210']);
  assert.deepEqual([...orders(2)].sort(), ['01', '10']);
});

test('a new attempt changes the order of every question', () => {
  for (let from = 0; from < 6; from += 1) {
    for (const r of [0, 0.4, 0.99]) {
      const before = startRehearsal(FX12, 0, 2, () => from / 6);
      const again = startRehearsal(FX12, 0, 2, () => r, before);
      again.draws.forEach((draw, i) => [2, 3].forEach((count) => assert.notDeepEqual(optionOrder(draw, count), optionOrder(before.draws[i], count))));
    }
  }
});

test('a rehearsal scores picks: a right one costs nothing, a wrong one its points, a đình chỉ one stops it but it goes on', () => {
  const questions = rehearsalQuestions(FX.course, FX12, 1, 'manual');
  let state = startRehearsal(FX12, 1, 1, () => 0.5);
  assert.deepEqual(state, { no: 1, draws: [3], i: 0, score: 100, picked: null, log: [], stopped: null, done: false });
  assert.equal(nextQuestion(state, 1), state);
  state = answerRehearsal(state, questions[0], 2);
  assert.equal(state.score, 95);
  assert.equal(answerRehearsal(state, questions[0], 0), state);
  assert.deepEqual(state.log.map((l) => [l.no, l.fault.id]), [[1, 'stall']]);
  assert.ok(rehearsalPassed(state, FX12));
  const stopped = answerRehearsal({ ...state, picked: null }, questions[0], 1);
  assert.equal(stopped.score, 95);
  assert.equal(stopped.stopped.id, 'startTimeout30');
  assert.ok(!rehearsalPassed(stopped, FX12));
  const after = answerRehearsal({ ...stopped, picked: null }, questions[0], 2);
  assert.equal(after.stopped.id, 'startTimeout30');
  const right = answerRehearsal(startRehearsal(FX12, 1, 1, () => 0), questions[0], 0);
  assert.deepEqual([right.score, right.log], [100, []]);
  const done = nextQuestion(right, 1);
  assert.deepEqual([done.done, done.i, done.picked], [true, 0, null]);
  assert.equal(answerRehearsal(done, questions[0], 2), done);
  assert.deepEqual(nextQuestion(right, 2), { ...right, i: 1, picked: null });
});

test('the score never goes below zero', () => {
  const state = answerRehearsal({ ...startRehearsal(FX12, 0, 1, () => 0), score: 3 }, { no: 2, options: [{ fault: null }, { fault: { points: 5 } }] }, 1);
  assert.equal(state.score, 0);
  assert.ok(!rehearsalPassed(state, FX12));
});

const SIM = realSimModule();
for (const rule of SIM?.simulator.rules ?? []) {
  for (const gearbox of ['manual', 'automatic']) {
    test(`real data, ${rule.id}, ${gearbox}: 11 lessons and every exercise has a question with one right option`, () => {
      for (const e of SIM.course.exercises) {
        const card = lesson(SIM.course, rule, e.no, gearbox);
        assert.ok(card.steps.length && [card.goal, ...card.steps.map((s) => s.text), ...card.look].every((t) => t && !t.includes('{')), `bài ${e.no}`);
      }
      const questions = rehearsalQuestions(SIM.course, rule, 0, gearbox);
      for (const q of questions) {
        assert.equal(q.options.filter((o) => !o.fault).length, 1, q.scene);
        assert.ok(q.options.every((o) => o.fault !== undefined), q.scene);
      }
      if (gearbox === 'automatic') assert.ok(questions.every((q) => q.options.every((o) => !/côn/.test(o.text))), 'clutch text for automatic');
    });
  }
}
