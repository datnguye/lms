import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PAIRS, bestOf, deal, flip, levels, record, scoreOf, settle, signPairs, tick } from '../../../src/web/business/sign-match.js';
import { dataIds, readData, seeded } from '../../helpers.mjs';

const sign = (id, text, answer, options, extra = {}) => ({ id, chapter: 5, group: 'warning', text, options, answer, image: `${id}.webp`, ...extra });
const MEANING = 'Biển báo này có ý nghĩa như thế nào?';

test('signPairs keeps sign questions whose right answer states the meaning, verbatim', () => {
  const cases = [
    [sign(1, MEANING, 2, ['Báo trước sắp đến bến phà.', 'Báo hiệu đường có ổ gà, lồi lõm.']), true],
    [sign(2, 'Biển này có tác dụng như thế nào?', 1, ['Phân chia các làn xe chạy cùng chiều nhau.', 'Khác.']), true],
    [sign(3, MEANING, 2, ['Khác.', 'Báo hiệu đường có ổ gà, lồi lõm.']), false],
    [sign(4, MEANING, 1, ['Biển 1.', 'Biển 2.']), false],
    [sign(5, MEANING, 1, ['Cả hai biển.', 'Khác.']), false],
    [sign(6, MEANING, 1, ['Ý 1 và ý 3.', 'Khác.']), false],
    [sign(7, MEANING, 1, ['Không biển nào.', 'Khác.']), false],
    [sign(8, 'Biển số 2 có ý nghĩa như thế nào?', 1, ['Cấm xe ô tô khách.', 'Khác.']), false],
    [sign(9, 'Biển nào cấm xe tải vượt?', 1, ['Cấm xe tải vượt.', 'Khác.']), false],
    [sign(10, MEANING, 1, ['Cấm xe ô tô khách.', 'Khác.'], { image: null }), false],
    [sign(11, MEANING, 1, ['Cấm dừng và đỗ xe.', 'Khác.'], { group: undefined }), false],
    [sign(12, 'Các vạch dưới đây có tác dụng như thế nào?', 1, ['Phân chia hai chiều xe chạy ngược chiều nhau.', 'Khác.'], { group: 'marking' }), false],
    [sign(13, 'Các biển báo này có ý nghĩa như thế nào?', 1, ['Báo trước đoạn đường sụt lở.', 'Khác.']), false],
  ];
  const pairs = signPairs(cases.map(([q]) => q));
  assert.deepEqual(pairs.map((p) => p.id), [1, 2]);
  assert.deepEqual(pairs[0], { id: 1, image: '1.webp', text: 'Báo hiệu đường có ổ gà, lồi lõm.' });
});

test('the real b and a1 banks still open every level', { skip: !dataIds.length }, () => {
  for (const [id, count] of [['b', 22], ['a1', 11]]) {
    const pairs = signPairs(readData(id, 'questions.json'));
    assert.equal(pairs.length, count, id);
    assert.deepEqual(levels(pairs), [1, 2, 3], id);
  }
});

const pairsOf = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, image: `${i + 1}.webp`, text: `Nghĩa ${i + 1}` }));

test('levels open by how many pairs the module has', () => {
  for (const [n, want] of [[5, []], [6, [1]], [9, [1, 2]], [10, [1, 2, 3]]]) assert.deepEqual(levels(pairsOf(n)), want);
});

test('deal lays out each chosen pair as a sign card and a text card, the same for the same seed', () => {
  PAIRS.forEach((n, i) => {
    const game = deal(pairsOf(12), i + 1, seeded(7));
    assert.equal(game.pairs.length, n);
    assert.equal(game.cards.length, 2 * n);
    for (const pair of game.pairs) assert.deepEqual(game.cards.filter((c) => c.id === pair.id).map((c) => c.face).sort(), ['sign', 'text']);
    assert.deepEqual(game, deal(pairsOf(12), i + 1, seeded(7)));
  });
  assert.notDeepEqual(deal(pairsOf(12), 1, seeded(7)).cards, deal(pairsOf(12), 1, seeded(8)).cards);
});

const indexes = (game, id) => game.cards.flatMap((c, i) => (c.id === id ? [i] : []));
const other = (game, id) => game.cards.findIndex((c) => c.id !== id);

test('flip: open, match, miss, settle, and flips that change nothing', () => {
  const start = deal(pairsOf(6), 1, seeded(1));
  const [a, b] = indexes(start, start.cards[0].id);
  const one = flip(start, a);
  assert.deepEqual([one.open, one.started, one.last, one.moves], [[a], true, 'open', 0]);
  for (const index of [a, -1, 99]) assert.equal(flip(one, index), one);
  const match = flip(one, b);
  assert.deepEqual([match.open, match.matched, match.moves, match.last, match.done], [[], [start.cards[0].id], 1, 'match', false]);
  assert.equal(flip(match, a), match);
  const c = other(start, start.cards[0].id);
  const wrong = start.cards.findIndex((card, i) => i !== c && card.id !== start.cards[c].id && card.id !== start.cards[0].id);
  const missed = flip(flip(match, c), wrong);
  assert.deepEqual([missed.open, missed.moves, missed.last], [[c, wrong], 2, 'miss']);
  assert.deepEqual(settle(missed).open, []);
  assert.equal(settle(match), match);
  const next = flip(missed, wrong);
  assert.deepEqual([next.open, next.last], [[wrong], 'open']);
});

function solve(game) {
  let state = game;
  for (const pair of game.pairs) for (const i of indexes(game, pair.id)) state = flip(state, i);
  return state;
}

test('the last match ends the game; tick runs only between the first flip and the end', () => {
  const start = deal(pairsOf(6), 1, seeded(3));
  assert.equal(tick(start, 5), start);
  const running = tick(flip(start, 0), 2.5);
  assert.equal(running.seconds, 2.5);
  const done = solve(start);
  assert.deepEqual([done.done, done.moves, done.matched.length], [true, 6, 6]);
  assert.equal(tick(done, 5), done);
  assert.equal(flip(done, 0), done);
});

test('scoreOf: 100 a pair, less 10 a miss and 1 a whole second, never below 0', () => {
  const base = { matched: [1, 2, 3, 4, 5, 6] };
  for (const [moves, seconds, want] of [[6, 0, 600], [8, 30.9, 550], [6, 59, 541], [40, 600, 0]]) assert.equal(scoreOf({ ...base, moves, seconds }), want);
});

test('record keeps the best per level: higher score, then faster; bestOf reads it back', () => {
  const game = (level, moves, seconds) => ({ level, moves, seconds, matched: [1, 2, 3, 4, 5, 6] });
  const first = record(undefined, game(1, 6, 20.4));
  assert.deepEqual(first, { signs: { best: { 1: { score: 580, seconds: 20, moves: 6 } } }, best: true });
  assert.deepEqual(record({ best: 'junk' }, game(2, 6, 0)).signs.best, { 2: { score: 600, seconds: 0, moves: 6 } });
  assert.equal(record(first.signs, game(1, 7, 10)).best, true);
  assert.equal(record(first.signs, game(1, 7, 11)).best, false);
  assert.equal(record(first.signs, game(1, 8, 1)).best, false);
  assert.deepEqual(record(first.signs, game(1, 8, 1)).signs, first.signs);
  assert.deepEqual(bestOf(first.signs, 1), { score: 580, seconds: 20, moves: 6 });
  for (const saved of [undefined, null, { best: 3 }, first.signs]) assert.equal(bestOf(saved, 3), null);
});
