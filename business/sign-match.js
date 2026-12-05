/** Ghép biển báo rules as pure functions: which questions make a pair, the deal, flips, the clock, the score and the best per level. Time comes in as seconds from the page; every call returns a new game. */

import { shuffle } from './random.js';

export const PAIRS = [6, 8, 10];
const POINTS_PER_PAIR = 100;
const MISS_COST = 10;
const SECOND_COST = 1;

const ASKS_MEANING = /(ý nghĩa|tác dụng) như thế nào/;
const NAMES_ONE_OF_MANY = /(Biển|Vạch) số \d/;
const REFERS_TO_PICTURE = /^((Biển|Vạch|Hình|Ý) \d|Cả (hai|ba)|Không biển)/i;
const SEVERAL_SIGNS = /^Các biển/;

/**
 * Cặp biển báo: the road-sign questions (they carry a sign `group`, not a `marking`) with an image that ask what the sign in it means,
 * not a picture of several signs (`Các biển…`) nor one numbered sign among several, and whose right answer says that meaning rather than pointing at the picture.
 * One pair per answer text, so no two text cards read the same. Text is verbatim: `{ id, image, text }`.
 */
export function signPairs(questions) {
  const seen = new Set();
  return questions.flatMap((q) => {
    const text = q.options[q.answer - 1];
    const fits = q.group && q.group !== 'marking' && q.image && !SEVERAL_SIGNS.test(q.text) && ASKS_MEANING.test(q.text) && !NAMES_ONE_OF_MANY.test(q.text) && !REFERS_TO_PICTURE.test(text) && !seen.has(text);
    if (!fits) return [];
    seen.add(text);
    return [{ id: q.id, image: q.image, text }];
  });
}

/** The levels (1-based) with enough pairs to deal. */
export const levels = (pairs) => PAIRS.flatMap((n, i) => (pairs.length >= n ? [i + 1] : []));

/** A new game at `level`: that many pairs drawn at random, each as a sign card and a text card, shuffled. */
export function deal(pairs, level, random) {
  const chosen = shuffle(pairs, random).slice(0, PAIRS[level - 1]);
  const cards = shuffle(chosen.flatMap((pair) => [{ id: pair.id, face: 'sign' }, { id: pair.id, face: 'text' }]), random);
  return { level, pairs: chosen, cards, open: [], matched: [], moves: 0, seconds: 0, started: false, last: null, done: false };
}

const isMiss = (game) => game.open.length === 2;

/** Turn back an unmatched pair; nothing else changes. */
export const settle = (game) => (isMiss(game) ? { ...game, open: [] } : game);

/**
 * Lật card `index`. A second card makes a move: the same question is a match and stays face up, else both wait face up
 * until `settle` (or the next flip, which settles first). An open, matched or missing card, or a finished game, changes nothing.
 * `last` says what the flip did: `open`, `match` or `miss`.
 */
export function flip(game, index) {
  const ready = settle(game);
  const card = ready.cards[index];
  if (ready.done || !card || ready.open.includes(index) || ready.matched.includes(card.id)) return game;
  if (!ready.open.length) return { ...ready, open: [index], started: true, last: 'open' };
  const moves = ready.moves + 1;
  if (ready.cards[ready.open[0]].id !== card.id) return { ...ready, open: [ready.open[0], index], moves, last: 'miss' };
  const matched = [...ready.matched, card.id];
  return { ...ready, open: [], matched, moves, last: 'match', done: matched.length === ready.pairs.length };
}

/** The clock runs from the first flip to the last match. */
export const tick = (game, seconds) => (game.started && !game.done ? { ...game, seconds: game.seconds + seconds } : game);

/** Điểm: 100 a pair, less 10 for each miss and 1 for each whole second, never below 0. */
export function scoreOf(game) {
  const misses = game.moves - game.matched.length;
  return Math.max(0, POINTS_PER_PAIR * game.matched.length - MISS_COST * misses - SECOND_COST * Math.floor(game.seconds));
}

const whole = (n) => Number.isInteger(n) && n >= 0;
const bests = (saved) => (saved?.best && typeof saved.best === 'object' ? saved.best : {});
/** Kỷ lục order: the higher score, then the fewer seconds; anything beats nothing. */
export const better = (a, b) => !b || a.score > b.score || (a.score === b.score && a.seconds < b.seconds);

/** The saved `signs` sub-key as the page writes it: the best of each level that exists, each `{ score, seconds, moves }` in whole numbers; null when none is left. */
export function readSigns(saved) {
  const kept = Object.entries(bests(saved)).filter(([level, b]) => PAIRS[level - 1] && whole(b?.score) && whole(b.seconds) && whole(b.moves));
  return kept.length ? { best: Object.fromEntries(kept.map(([level, { score, seconds, moves }]) => [level, { score, seconds, moves }])) } : null;
}

/**
 * Kỷ lục per level from the saved `signs` (`{ best: { [level]: { score, seconds, moves } } }`, anything else is ignored)
 * and a finished game: the new `signs` to save, and whether this game is the new best.
 */
export function record(saved, game) {
  const best = bests(saved);
  const result = { score: scoreOf(game), seconds: Math.floor(game.seconds), moves: game.moves };
  const won = better(result, best[game.level]);
  return { signs: { best: won ? { ...best, [game.level]: result } : best }, best: won };
}

/** The saved best of a level, or null. */
export const bestOf = (saved, level) => bests(saved)[level] ?? null;
