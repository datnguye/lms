import { ITEM_POINTS, LIVES, choose, go, levelOf, multiplier, scrollFactor, startRun, steer, stopRun, tick } from '../business/game.js';
import { JOURNEY, isOpen, mapQuestions, mapsOf, recordMapRun } from '../business/game-maps.js';
import { gameStats, itemOf, selection, unlocked } from '../business/game-unlocks.js';
import { LANE, drawScene, fitCanvas, present, readPalette } from './game-art.js';
import { mapPickHtml } from './game-map-pick.js';
import { drawItem, drawRoad, drawRoadside } from './game-maps-art.js';
import { createGameMusic } from './game-music.js';
import { SIZE, drawGrid, riderGrid } from './game-sprites.js';
import { ICON, esc, fmtNumber } from './format.js';
import { askGoogleLink, explainHtml, optionsHtml, questionHtml } from './views.js';

/** Chạy Bằng Lái `#/m/<id>/game` and `#/m/<id>/game/<map>`: the start screen, the run (canvas, question board, keys, swipes, pause, sound) and the end screen with Vì sao sai?; Thử thách hằng ngày runs it with its own setup. */

const END_DELAY = 1500;
const FLASH_MS = 1000;
const SHAKE_MS = 300;
const SWIPE = 30;
const PEEK = 12;
const ROAD_SPEED = 40;
const FLAG = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4h13l-2 4 2 4H5"/></svg>';
const ITEM_NAMES = { pothole: 'ổ gà', cone: 'nón giao thông', fuel: 'can xăng' };
const HITS = { pothole: 'Vấp ổ gà', cone: 'Đụng nón giao thông', fuel: 'Nhặt can xăng' };
const SCORE_MS = 600;
const HELMET = '<svg class="icon game-helmet" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17a9 9 0 0 1 18 0v1H3zM12 8V5M3 17h10l2-4"/></svg>';
const REASONS = {
  lives: () => 'Hết mũ bảo hiểm.',
  critical: (run) => `Sai câu điểm liệt (câu ${run.last.id}): ở bài thi thật là trượt.`,
  stopped: () => 'Bạn đã dừng chạy.',
  done: (run, place) => `Bạn đã đi hết ${run.order.length} câu${place ? ` của ${place}` : ''}.`,
};
const reasonOf = (run) => REASONS[run.end](run, state.setup.place);
const HEADINGS = { done: 'Về đích!', stopped: 'Đã dừng', lives: 'Hết lượt', critical: 'Hết lượt' };
const cleared = (run) => run.end === 'done' || run.right >= (state.setup.target ?? Infinity);
const headingOf = (run) => (cleared(run) ? HEADINGS.done : HEADINGS[run.end]);
const SPARKS = { 1: 10, 2: 20, 3: 30 };
const CONFETTI = 24;

const music = createGameMusic();
const fresh = () => ({ key: null, setup: null, screen: 'start', run: null, paused: false, result: null, focus: null, endTimer: 0, frame: 0, last: 0, scroll: 0, roadWidth: 3 * LANE, bikeX: null, gateY: null, readElapsed: 0, flashUntil: 0, shakeUntil: 0, scoreUntil: 0, sparks: [], passing: [], finish: null });
let state = fresh();
let view = null;
const walled = [];

const $ = (id) => document.getElementById(id);
const announce = (text) => { $('live').textContent = text; };
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const reduceMotion = () => motion.matches;

/** The map after `map` in Chọn bản đồ when it is open, else null. */
function nextMap(m, map, maps) {
  const all = mapsOf(m);
  const next = all[all.findIndex((each) => each.id === map.id) + 1];
  return next && isOpen(next, maps) ? next : null;
}

/** A finished run on `map`: Kỷ lục of the module and of the map, Về đích once, Bản đồ tiếp after a run that clears it; Phố cổ shows the module's Kỷ lục, another map its own. */
function recordMap(ctx, m, map, run) {
  const game = ctx.progress.game(m);
  const was = game.maps[map.id];
  const maps = recordMapRun(game.maps, map, run);
  ctx.progress.game(m, { best: Math.max(game.best, run.score), maps });
  const best = map.id === JOURNEY ? game.best : was?.best ?? 0;
  const next = run.right >= map.target ? nextMap(m, map, maps) : null;
  return { best: Math.max(best, run.score), isNew: run.score > best, previous: best, notes: maps[map.id].cleared && !was?.cleared ? [`✓ Về đích ${map.name}`] : [], next: next && { href: `#/m/${m.id}/game/${next.id}`, name: next.name } };
}

/**
 * What a run on `map` (from `findMap`) plays: `key` (a new key starts over), `title`, `topic`, `questions`, `order` (fixed, or null to draw by need),
 * `random` (road items; Math.random when absent), `map` (the scenery), `place` (named in the end reason), `target` (right answers that clear the map, or none), `best` and `goal` for the start screen, `picker` (Chọn bản đồ), `start` (another start screen),
 * `record(ctx, m, run) → { best (null: no Kỷ lục line), isNew, previous (the Kỷ lục before the run), notes, share, next (Bản đồ tiếp `{ href, name }` or null) }`, `back` `{ href, label, here }` (here: a button back to the start screen), `again`,
 * `readSwitch` (Chờ tôi đọc xong offered; off, the run is always timed), `lives` (helmets, or null: no answer ends the run early and the HUD shows no helmets), `started(ctx, m)` (called at Bắt đầu chạy), `answered(ctx, m, run)` (called after each counted answer).
 */
export function runnerSetup(ctx, m, map) {
  const game = ctx.progress.game(m);
  const journey = map.id === JOURNEY;
  return {
    key: `${m.id}:${map.id}`, title: journey ? 'Chạy Bằng Lái' : map.name, topic: journey ? '' : `${map.topic} · ${map.count} câu`, questions: mapQuestions(m, map), order: null,
    map: map.id, place: journey ? '' : map.name, target: map.target, best: journey ? game.best : game.maps[map.id]?.best ?? 0,
    goal: game.maps[map.id]?.cleared ? '✓ Đã về đích' : `Về đích khi đúng ${map.target} câu trong một lượt`, picker: mapPickHtml(m, game.maps, map.id), start: null,
    record: (c, module, run) => recordMap(c, module, map, run), back: { href: `#/m/${m.id}/play`, label: 'Về trò chơi', here: false }, again: 'Chạy lại',
    readSwitch: true, lives: LIVES, started: () => {}, answered: () => {},
  };
}

/** True while a run is on screen (no footer, the page fits the window). */
export const gameRunning = () => state.screen === 'play';

function newRun(ctx, m) {
  const { setup } = state;
  const untimed = setup.readSwitch && ctx.progress.game(m).untimed;
  return startRun({ questions: setup.questions, order: setup.order ?? undefined, report: ctx.progress.weak(m), criticalFails: Boolean(ctx.progress.selectedRule(m).criticalFails), untimed, random: setup.random ?? Math.random, lives: setup.lives });
}

const toggle = (id, label, on, hint) => `<label class="game-switch"><input type="checkbox" role="switch" id="${id}" ${on ? 'checked' : ''}${hint ? ` aria-describedby="${id}-hint"` : ''}><span>${label}</span></label>${hint ? `<p class="muted small game-hint" id="${id}-hint">${hint}</p>` : ''}`;

/** Âm thanh and, when the mode offers it, Chờ tôi đọc xong, shared by every run of the module. */
const switchesHtml = ({ muted, untimed }, readSwitch) => `<div class="game-switches">${toggle('game-sound-pick', 'Âm thanh', !muted)}${readSwitch ? toggle('game-untimed', 'Chờ tôi đọc xong', untimed, 'Không giới hạn thời gian đọc: xe dừng trước vạch tới khi bạn bấm Đi ngay.') : ''}</div>`;
const KEYS_HELP = `<p class="muted small game-keys"><span class="game-keys-board">Bàn phím: <kbd>←</kbd> <kbd>→</kbd> đổi làn, <kbd>1</kbd>–<kbd>4</kbd> sang làn đáp án, bấm lần nữa hoặc <kbd>Space</kbd> để đi ngay, <kbd>Esc</kbd> tạm dừng, <kbd>M</kbd> âm thanh.</span>
  <span>Điện thoại: chạm đáp án để sang làn đó, chạm lần nữa hoặc chạm mặt đường để đi ngay; vuốt ngang cũng đổi làn.</span></p>`;

function startHtml(ctx, m) {
  const game = ctx.progress.game(m);
  const { setup } = state;
  const backRow = `<p class="back-row"><a href="#/m/${m.id}/play">${ICON.back}Về trò chơi</a></p>`;
  const switches = switchesHtml(game, setup.readSwitch);
  if (setup.start) return `<section class="game game-start" aria-labelledby="game-h">${backRow}${setup.start(switches)}${KEYS_HELP}</section>`;
  const critical = ctx.progress.selectedRule(m).criticalFails ? ' Sai câu điểm liệt là hết lượt ngay.' : '';
  return `<section class="game game-start" aria-labelledby="game-h">${backRow}
    <div class="game-hero"><canvas class="game-preview" id="game-canvas" aria-hidden="true"></canvas>
    <div class="game-intro"><h1 id="game-h">${esc(setup.title)}</h1>
      ${setup.topic ? `<p class="game-topic">${esc(setup.topic)}</p>` : ''}
      <p>Đổi làn để chạy qua cổng của đáp án đúng. Sai mất một mũ bảo hiểm, hết ${LIVES} mũ là hết lượt.${critical}</p>
      <p>Giữa hai câu, đổi làn để né ổ gà và nón giao thông (−${ITEM_POINTS} điểm, mất chuỗi) và ăn can xăng (+${ITEM_POINTS}).</p>
      ${setup.best ? `<p class="game-best">Kỷ lục <b>${fmtNumber(setup.best)}</b></p>` : ''}
      <p class="game-goal">${esc(setup.goal)}</p>
      ${switches}
      <div class="row"><button class="primary" id="game-start">${ICON.play}Bắt đầu chạy</button>${setup.picker ? `<button class="game-to-maps" id="game-to-maps">${ICON.down}Chọn bản đồ</button>` : ''}</div>
      ${KEYS_HELP}</div></div>
    ${setup.picker}
  </section>`;
}

const livesLabel = (lives) => `Còn ${lives} mũ bảo hiểm`;
const reached = (run) => run.right >= (state.setup.target ?? Infinity);
const goalHtml = (run) => `${FLAG}<span class="game-goal-word">Đích </span>${reached(run) ? '✓<span class="game-goal-word"> · đường thưởng</span>' : `${run.right}/${state.setup.target}`}`;
const livesHtml = (lives) => Array.from({ length: LIVES }, (_, i) => HELMET.replace('game-helmet', `game-helmet${i < lives ? '' : ' lost'}`)).join('');
const soundLabel = (on) => `${ICON.sound}<span class="lbl">Âm thanh</span>`.replace('<svg class="icon"', `<svg class="icon${on ? '' : ' off'}"`);

function playHtml(ctx, m) {
  const { run, setup } = state;
  const on = !ctx.progress.game(m).muted;
  return `<section class="game game-play" aria-labelledby="game-h">
    <h1 id="game-h" class="sr-only" tabindex="-1">${esc(setup.title)}</h1>
    <div class="game-hud">
      <p class="game-score"><span class="lbl-sm">Điểm</span> <b id="game-score">${fmtNumber(run.score)}</b> <span class="game-mult" id="game-mult"></span></p>
      ${run.lives === null ? '' : `<p class="game-lives" id="game-lives" role="img" aria-label="${livesLabel(run.lives)}">${livesHtml(run.lives)}</p>`}
      <p class="game-level" id="game-level">Mức ${run.level}</p>
      ${setup.target ? `<p class="game-goal-hud" id="game-goal">${goalHtml(run)}</p>` : ''}
      <span class="grow"></span>
      <button id="game-pause" aria-label="Tạm dừng">${ICON.pause}<span class="lbl">Tạm dừng</span></button>
      <button id="game-sound" aria-pressed="${on}" aria-label="Âm thanh">${soundLabel(on)}</button>
    </div>
    <div class="game-field" id="game-field">
      <canvas id="game-canvas" aria-hidden="true"></canvas>
      <section class="game-board" id="game-board" aria-labelledby="game-qn" hidden></section>
      <button class="more-below game-more" id="game-more" hidden></button>
      <p class="game-flash" id="game-flash" aria-hidden="true" hidden></p>
      <div class="game-paused" id="game-paused" role="dialog" aria-modal="true" aria-labelledby="game-paused-h" hidden>
        <h2 id="game-paused-h">Đang tạm dừng</h2>
        <p class="muted">Thời gian đọc đứng yên tới khi bạn chạy tiếp.</p>
        <div class="row"><button class="primary" id="game-resume">${ICON.play}Chạy tiếp</button><button id="game-stop">${ICON.close}Dừng chạy</button></div>
      </div>
    </div>
  </section>`;
}

const PICK_HINT = '<span class="game-pick-hint" aria-hidden="true"><span class="touch">Chạm lần nữa để đi</span><span class="keys">Chọn lại hoặc Space để đi</span></span>';
const isPicked = (run, i) => run.phase === 'read' && run.picked === i + 1 && run.lane === i;
const optionMarks = (run, i) => `${run.lane === i ? ' here' : ''}${isPicked(run, i) ? ' picked' : ''}`;

/** The bike's lane and the picked option (in its lane, waiting for a second pick) on the board's options. */
function markOptions(run) {
  document.querySelectorAll('.game-option').forEach((option, i) => {
    option.classList.toggle('here', i === run.lane);
    option.classList.toggle('picked', isPicked(run, i));
  });
}

function boardHtml(ctx, m, run, verdict) {
  const q = run.order[run.index];
  const url = q.image && ctx.imageUrl(ctx.catalog.base, m.bank ?? m.id, q.image);
  const critical = run.criticalFails && q.critical ? '<span class="tag crit">⚠ Điểm liệt</span>' : '';
  const options = q.options.map((text, i) => {
    const n = i + 1;
    const mark = verdict && (n === q.answer ? ' right' : n === verdict.chosen ? ' wrong' : '');
    const said = verdict && (n === q.answer ? '<span class="verdict">✓ Đáp án đúng</span>' : n === verdict.chosen ? '<span class="verdict">✕ Bạn chọn</span>' : '');
    return `<button class="game-option${optionMarks(run, i)}${mark || ''}" data-option="${n}" ${verdict ? 'aria-disabled="true"' : ''}><span class="key">${n}</span><span class="game-option-text">${esc(text)}</span>${said || PICK_HINT}<span class="game-here">${ICON.motorbike}<span class="sr-only">(làn đang đứng)</span></span></button>`;
  }).join('');
  const head = verdict ? `<p class="game-verdict ${verdict.right ? 'ok' : 'bad'}">${esc(verdict.text)}</p>` : `<button id="game-go">${ICON.up}<span class="lbl">Đi ngay</span></button>`;
  return `<div class="game-board-head"><h2 id="game-qn" tabindex="-1">Câu ${run.index + 1}</h2>${critical}<span class="grow"></span>${head}</div>
    <p class="game-q-text">${esc(q.text)}</p>
    ${url ? `<img class="game-q-img" crossorigin="anonymous" src="${url}" alt="Hình minh họa cho câu ${q.id}">` : ''}
    <div class="game-options" role="group" aria-label="Đáp án">${options}</div>
    ${run.untimed || verdict ? '' : '<div class="game-read" aria-hidden="true"><i id="game-read"></i></div>'}`;
}

function missedHtml(ctx, m, run) {
  const items = run.missed.map(({ id, chosen }) => {
    const q = m.questions.find((question) => question.id === id);
    const critical = run.criticalFails && q.critical ? '<span class="tag crit">⚠ Điểm liệt</span>' : '';
    const ask = askGoogleLink(ctx, m, { question: q, chosen }).replace(' id="ask-google"', '');
    return `<li class="panel game-miss"><div class="row"><span class="tag">Câu ${q.id}</span>${critical}</div>${questionHtml(ctx, m, q, '')}${optionsHtml(q, chosen, 'review')}${explainHtml(q)}<div class="row">${ask}</div></li>`;
  }).join('');
  return `<section id="game-missed" aria-labelledby="h-missed"><h2 id="h-missed">Vì sao sai?</h2><ol class="game-missed">${items}</ol></section>`;
}

const confettiHtml = () => `<div class="game-confetti" aria-hidden="true">${Array.from({ length: CONFETTI }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 6) * 0.15}s"></i>`).join('')}</div>`;

function overHtml(ctx, m) {
  const { run, result, setup } = state;
  const weak = run.missed.length ? `<a class="btn" href="#/m/${m.id}/weak">${ICON.target}Luyện câu hay sai</a>` : '';
  const before = result.previous ? `<span>trước: ${fmtNumber(result.previous)}</span>` : '';
  const record = result.best === null ? '' : `<div class="fact"><b class="${result.isNew ? 'game-record' : ''}">${result.isNew ? '✓ Kỷ lục mới' : fmtNumber(result.best)}</b>${result.isNew ? before : '<span>Kỷ lục</span>'}</div>`;
  const opened = result.opened.length ? `<div class="game-unlocked"><ul class="game-notes">${result.opened.map((name) => `<li>${ICON.spark}<span>Mở khóa: <b>${esc(name)}</b></span></li>`).join('')}</ul><a href="#/m/${m.id}/garage">Gara${ICON.chev}</a></div>` : '';
  const back = setup.back.here ? `<button id="game-home">${ICON.back}${esc(setup.back.label)}</button>` : '';
  const primary = result.share || result.next ? '' : 'primary';
  const next = result.next ? `<a class="btn primary" href="${result.next.href}">${ICON.play}Bản đồ tiếp: ${esc(result.next.name)}</a>` : '';
  return `<section class="game game-over" aria-labelledby="game-h">
    <p class="back-row"><a href="#/m/${m.id}/play">${ICON.back}Về trò chơi</a></p>
    ${cleared(run) && !reduceMotion() ? confettiHtml() : ''}
    <h1 id="game-h" tabindex="-1">${headingOf(run)}</h1>
    <p class="game-reason">${esc(reasonOf(run))}</p>
    <div class="facts game-facts">
      <div class="fact"><b>${fmtNumber(run.score)}</b><span>Điểm</span></div>
      ${record}
      <div class="fact"><b>Đúng ${run.right}/${run.lives === null ? run.order.length : run.answered}</b><span>câu</span></div>
      <div class="fact"><b>${run.bestStreak}</b><span>Chuỗi dài nhất</span></div>
    </div>
    ${result.notes.length ? `<ul class="game-notes">${result.notes.map((note) => `<li>${esc(note)}</li>`).join('')}</ul>` : ''}
    ${opened}
    <div class="row">${next}${result.share ? `<button class="primary" id="daily-share">${ICON.share}Chia sẻ ảnh</button>` : ''}<button class="${primary}" id="game-again">${ICON.refresh}${esc(setup.again)}</button>${weak}${back}</div>
    ${run.missed.length ? missedHtml(ctx, m, run) : ''}
  </section>`;
}

/** The page for the current screen; `setup` from `runnerSetup()` or another mode's. */
export function gamePage(ctx, m, setup) {
  if (state.key !== setup.key) {
    stopLoop();
    state = { ...fresh(), key: setup.key, focus: 'game-start' };
  }
  state.setup = setup;
  if (state.screen === 'play') return playHtml(ctx, m);
  if (state.screen === 'over') return overHtml(ctx, m);
  return startHtml(ctx, m);
}

function stopLoop() {
  cancelAnimationFrame(state.frame);
  clearTimeout(state.endTimer);
  state.frame = 0;
}

function hud() {
  const { run } = state;
  $('game-score').textContent = fmtNumber(run.score);
  const times = multiplier(run.streak);
  $('game-mult').textContent = times > 1 ? `×${times}` : '';
  if (run.lives !== null) {
    $('game-lives').setAttribute('aria-label', livesLabel(run.lives));
    $('game-lives').innerHTML = livesHtml(run.lives);
  }
  $('game-level').textContent = `Mức ${run.level}`;
  if (state.setup.target) $('game-goal').innerHTML = goalHtml(run);
}

/** The score glows green on a gain or red on a loss from the road for a moment. */
function pulseScore(kind, now) {
  $('game-score').parentElement.className = `game-score ${kind}`;
  state.scoreUntil = now + SCORE_MS;
}

function flash(text, kind, now) {
  const node = $('game-flash');
  node.textContent = text;
  node.className = `game-flash ${kind}`;
  node.hidden = false;
  state.flashUntil = now + FLASH_MS;
}

function showBoard(verdict) {
  const board = $('game-board');
  const held = document.activeElement;
  const wasHere = !held || held === document.body || held.id === 'game-h' || board.contains(held);
  board.innerHTML = boardHtml(view.ctx, view.m, state.run, verdict);
  board.hidden = false;
  if (verdict) board.querySelector('.game-option.right')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  else board.scrollTop = 0;
  if (wasHere) $('game-qn').focus({ preventScroll: true });
  board.querySelector('img')?.decode().then(measureBoard, measureBoard);
  measureBoard();
}

/** Point at the answers below the bottom of the board on a pointer just under it, while the question waits for an answer; an answer whose top line shows is not below. */
function markHidden() {
  const board = $('game-board');
  const more = $('game-more');
  const bottom = board.getBoundingClientRect().bottom;
  const hidden = board.hidden || !$('game-go') ? [] : [...board.querySelectorAll('.game-option')].flatMap((option, i) => (option.getBoundingClientRect().top > bottom - PEEK ? [i + 1] : []));
  more.hidden = !hidden.length;
  more.innerHTML = `${ICON.down}Còn đáp án ${hidden.join(', ')} bên dưới`;
  more.style.top = `${board.offsetTop + board.offsetHeight + 6}px`;
}

function measureBoard() {
  if (!view?.size) return;
  const board = $('game-board');
  view.boardBottom = board && !board.hidden ? ((board.offsetTop + board.offsetHeight) * view.size.ratio) / view.size.scale : 0;
  if (board && !board.hidden) markHidden();
}

function hideBoard() {
  const board = $('game-board');
  const inside = board.contains(document.activeElement);
  board.hidden = true;
  board.replaceChildren();
  $('game-more').hidden = true;
  view.boardBottom = 0;
  if (inside) $('game-h').focus({ preventScroll: true });
}

/** A burst of sparks around the rider: 10, 20 or 30 with the Chuỗi đúng multiplier. */
function sparkle(times) {
  if (reduceMotion()) return;
  const count = SPARKS[times];
  state.sparks = Array.from({ length: count }, (_, i) => ({ x: 0, y: 0, dx: Math.cos((i * 2 * Math.PI) / count) * 30, dy: Math.sin((i * 2 * Math.PI) / count) * 30 - 10, life: 2 }));
}

/** A short × of sparks around the rider: can xăng picked up. */
function sparkleX() {
  if (reduceMotion()) return;
  state.sparks = [1, -1].flatMap((sx) => [1, -1].flatMap((sy) => [10, 20].map((v) => ({ x: 0, y: 0, dx: sx * v, dy: sy * v, life: 1.5 }))));
}

/** The line of the answer just given, with ` · Mức n` when it took the run up a level. */
function verdictOf(run) {
  const { last } = run;
  const up = run.level > levelOf(run.answered - 1) ? ` · Mức ${run.level}` : '';
  return { chosen: last.chosen, right: last.right, text: `${last.right ? `✓ Đúng +${last.points}` : `✕ Sai, đáp án đúng là ${run.order[run.index].answer}`}${up}` };
}

function answered(prev, run, now) {
  const { ctx, m } = view;
  const { last } = run;
  ctx.progress.practise(m, last.id, last.chosen);
  state.setup.answered(ctx, m, run);
  const { text } = verdictOf(run);
  const lost = run.lives !== null && run.lives < prev.lives && !run.end ? `. ${livesLabel(run.lives)}` : '';
  const levelUp = run.level > prev.level;
  const times = multiplier(run.streak);
  const combo = times > multiplier(prev.streak) ? `Chuỗi ${run.streak}! ×${times}` : '';
  const target = state.setup.target;
  const home = Boolean(target) && prev.right < target && run.right >= target;
  announce(`${text}${lost}${combo ? `. ${combo}` : ''}${home ? '. Về đích!' : ''}`);
  music.effect(last.right ? 'right' : 'wrong');
  if (lost) music.effect('helmet');
  if (combo) music.effect('combo');
  if (levelUp) music.setLevel(run.level);
  if (levelUp || home) music.effect('level');
  if (home) {
    state.finish = run.index;
    flash('Về đích! ✓', 'level', now);
  } else if (combo || levelUp) flash(combo ? `${combo}${levelUp ? ` · Mức ${run.level}` : ''}` : `Mức ${run.level}`, levelUp ? 'level' : 'combo', now);
  if (last.right) sparkle(home ? 3 : times);
  else if (!reduceMotion()) state.shakeUntil = now + SHAKE_MS;
  showBoard(verdictOf(run));
}

/** Save the run (the mode's record, then the right answers for Gara) and name the Gara items it opened. */
function finish(run) {
  const { ctx, m } = view;
  music.finale(cleared(run) ? 'finish' : 'over');
  const before = unlocked(gameStats(ctx.progress.game(m)));
  const result = state.setup.record(ctx, m, run);
  const after = unlocked(gameStats(ctx.progress.game(m, { right: ctx.progress.game(m).right + run.right })));
  state.result = { notes: [], share: false, ...result, opened: after.filter((id) => !before.includes(id)).map((id) => itemOf(id).name) };
  announce(`${headingOf(run)} ${reasonOf(run)} ${fmtNumber(run.score)} điểm.`);
  state.endTimer = setTimeout(showOver, run.end === 'stopped' ? 0 : END_DELAY);
}

function showOver() {
  stopLoop();
  state.screen = 'over';
  state.focus = 'game-h';
  view.render();
}

const capital = (text) => text[0].toUpperCase() + text.slice(1);

/** The x of the middle of `lane` of `lanes` on the road as drawn now. */
const laneMiddle = (lane, lanes) => (view.size.w - state.roadWidth) / 2 + ((lane + 0.5) * state.roadWidth) / lanes;

/** Items reached the bike: the one hit bumps (shake, red score) or is picked up (sparks, green score), the others ride on past; each is heard and read out. */
function meetItems(prev, run, now) {
  const { items, points } = run.met;
  const hit = items.find((item) => item.hit);
  const dodged = [...new Set(items.filter((item) => item.kind !== 'fuel' && !item.hit).map((item) => ITEM_NAMES[item.kind]))];
  state.passing.push(...items.filter((item) => !item.hit).map((item) => ({ kind: item.kind, x: laneMiddle(item.lane, run.lanes), y: 0 })));
  if (hit?.kind === 'fuel') {
    announce(`${HITS.fuel} +${points} điểm`);
    music.effect('pickup');
    sparkleX();
    pulseScore('gain', now);
  } else if (hit) {
    announce(`${HITS[hit.kind]}${points ? ` −${-points} điểm` : ''}${prev.streak ? ', mất chuỗi' : ''}`);
    music.effect('bump');
    if (!reduceMotion()) state.shakeUntil = now + SHAKE_MS;
    pulseScore('loss', now);
  } else if (dodged.length) {
    announce(`Đã né ${dodged.join(' và ')}`);
    music.effect('dodge');
  }
}

/** Take the next run state and react to what changed: a question shown, an answer, the end. */
function apply(next) {
  const prev = state.run;
  if (next === prev) return;
  const now = performance.now();
  state.run = next;
  if (next.answered > prev.answered) answered(prev, next, now);
  if (next.phase === 'read' && prev.phase === 'cruise') {
    state.readElapsed = 0;
    showBoard(null);
    announce(`Câu ${next.index + 1}`);
  }
  if (next.phase === 'cruise' && prev.phase === 'result') {
    state.gateY = null;
    hideBoard();
  }
  if (next.phase === 'cruise' && prev.phase === 'result' && next.items.length) {
    announce(capital(next.items.map((item) => `${ITEM_NAMES[item.kind]} ở làn ${item.lane + 1}`).join(', ')));
    music.effect('warn');
  }
  if (next.met !== prev.met) meetItems(prev, next, now);
  if (next.phase === 'read' && (next.lane !== prev.lane || next.picked !== prev.picked)) markOptions(next);
  if (next.phase === 'read' && next.picked !== null && next.picked !== prev.picked) announce(`Đã chọn ${next.picked}. Chọn lại để đi.`);
  else if (next.lane !== prev.lane && next.phase === prev.phase) announce(`Làn ${next.lane + 1}`);
  hud();
  if (next.end && !prev.end) finish(next);
}

function speed(run) {
  const reading = run.phase === 'read';
  if (reading && run.untimed && state.readElapsed > 2.5) return 0;
  return ROAD_SPEED * scrollFactor(run.level) * (reading ? 0.4 : 1) * (reduceMotion() ? 0.6 : 1);
}

function gateY(run, bikeY, dt) {
  if (run.phase === 'read') {
    const top = Math.min(bikeY - 40, view.boardBottom + 12);
    const p = run.untimed ? Math.min(1, state.readElapsed / 2.5) * 0.8 : 1 - run.clock / run.read;
    return top + (bikeY - 14 - top) * p;
  }
  if (run.phase === 'result' || run.phase === 'over') return state.gateY === null ? null : state.gateY + speed(run) * dt * 2;
  return null;
}

function frame(now) {
  state.frame = requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - state.last) / 1000);
  state.last = now;
  const { run } = state;
  if (!run || !view?.size) return;
  const { h } = view.size;
  const bikeY = Math.round(h * 0.82);
  const reduced = reduceMotion();
  if (!state.paused) {
    if (run.phase === 'read') state.readElapsed += dt;
    state.scroll += speed(run) * dt;
    state.gateY = gateY(run, bikeY, dt);
    if (!run.end) apply(tick(run, dt));
    for (const spark of state.sparks) {
      spark.x += spark.dx * dt;
      spark.y += spark.dy * dt;
      spark.life -= dt * 3;
    }
    for (const item of state.passing) item.y += speed(state.run) * dt;
    state.passing = state.passing.filter((item) => bikeY + item.y < h + 20);
  }
  const lanes = state.run.lanes;
  const follow = reduced ? 1 : Math.min(1, dt * 10);
  state.roadWidth += (lanes * LANE - state.roadWidth) * follow;
  const laneX = laneMiddle(state.run.lane, lanes);
  state.bikeX = state.bikeX === null ? laneX : state.bikeX + (laneX - state.bikeX) * Math.min(1, reduced ? 1 : dt * 12);
  const read = $('game-read');
  if (read && state.run.phase === 'read') read.style.transform = `scaleX(${Math.max(0, state.run.clock / state.run.read)})`;
  if (state.flashUntil && now > state.flashUntil) {
    state.flashUntil = 0;
    $('game-flash').hidden = true;
  }
  if (state.scoreUntil && now > state.scoreUntil) {
    state.scoreUntil = 0;
    $('game-score').parentElement.className = 'game-score';
  }
  const question = state.run.phase === 'read' || state.run.phase === 'result' || state.run.phase === 'over' ? state.run.order[state.run.index] : null;
  const gate = state.gateY === null || !question ? null : { y: state.gateY, lanes, right: state.run.last && state.run.phase !== 'read' ? question.answer : 0, chosen: state.run.phase !== 'read' ? state.run.last?.chosen : 0, finish: state.finish === state.run.index };
  const ahead = state.run.items.map((item) => ({ kind: item.kind, x: laneMiddle(item.lane, lanes), y: bikeY - item.due * speed(state.run), alpha: reduced ? 1 : Math.min(1, (item.lead - item.due) * 4) }));
  const items = [...ahead, ...state.passing.map((item) => ({ kind: item.kind, x: item.x, y: bikeY + item.y, alpha: 1 }))];
  draw({ scroll: state.scroll, roadWidth: state.roadWidth, lanes, bikeX: state.bikeX, bikeY, gate, sparks: state.sparks, items, bonus: reached(state.run) }, now / 1000);
  const shake = !reduced && now < state.shakeUntil ? Math.round(Math.sin(now / 20) * 2) : 0;
  present(view.canvas, view.buffer, view.size.scale, shake);
}

function draw(scene, t) {
  drawScene(view.buffer.getContext('2d'), view.size.w, view.size.h, { ...scene, palette: view.palette, theme: view.theme, item: view.item, rider: view.rider }, t);
}

/** The scenery of map `id`: its road with LANE-wide lanes (drawRoad keeps 2 px of shoulder each side) and its roadsides. */
function mapTheme(id, dark) {
  return (g, scroll, w, h, t, { left, right, lanes }) => {
    const road = { left: left - 2, right: right + 2, lanes };
    drawRoad(g, id, scroll, w, h, t, { road, dark });
    drawRoadside(g, id, scroll, w, h, t, { road, dark });
  };
}

/** The rider in the Gara look, seen from above with its trail behind, painted once: the bike's middle on (`x`, `y`). */
function riderOf(game) {
  const grid = riderGrid('top', selection(game.unlocks, gameStats(game)));
  const sprite = document.createElement('canvas');
  sprite.width = grid.w;
  sprite.height = grid.h;
  drawGrid(sprite.getContext('2d'), grid);
  return (g, x, y) => g.drawImage(sprite, Math.round(x - SIZE.top.w / 2), Math.round(y - SIZE.top.h / 3));
}

function drawPreview() {
  const { w, h } = view.size;
  draw({ scroll: 0, roadWidth: 3 * LANE, lanes: 3, bikeX: w / 2, bikeY: Math.round(h * 0.6), gate: null, sparks: [], items: [{ kind: 'fuel', x: w / 2 + LANE, y: Math.round(h * 0.3), alpha: 1 }], bonus: false }, 0);
  present(view.canvas, view.buffer, view.size.scale, 0);
}

function fit() {
  view.size = fitCanvas(view.canvas, view.buffer);
  measureBoard();
  if (state.screen === 'start') drawPreview();
}

const unwall = () => walled.splice(0).forEach((node) => { node.inert = false; });

/** While paused only the Đang tạm dừng box is live: everything around it, but the announcer, is inert. */
function wall() {
  unwall();
  for (let node = $('game-paused'); node !== document.body; node = node.parentElement) {
    walled.push(...[...node.parentElement.children].filter((sibling) => sibling !== node && !sibling.inert && !sibling.hasAttribute('aria-live')));
  }
  walled.forEach((node) => { node.inert = true; });
}

/** The app swapped the header while the run is paused: wall the new one off too. */
export function rewallGame() {
  if (state.paused && $('game-paused')) wall();
}

function pause() {
  if (state.screen !== 'play' || state.paused || state.run.end) return;
  state.paused = true;
  music.pause();
  $('game-paused').hidden = false;
  wall();
  $('game-resume').focus();
  announce('Đang tạm dừng');
}

function resume() {
  state.paused = false;
  state.last = performance.now();
  music.resume();
  $('game-paused').hidden = true;
  unwall();
  ($('game-board').hidden ? $('game-pause') : $('game-qn')).focus();
  announce('Chạy tiếp');
}

function setMuted(muted) {
  const { ctx, m } = view;
  ctx.progress.game(m, { muted });
  music.mute(muted);
  const button = $('game-sound');
  if (button) {
    button.setAttribute('aria-pressed', String(!muted));
    button.innerHTML = soundLabel(!muted);
  }
  announce(muted ? 'Đã tắt tiếng' : 'Đã bật tiếng');
}

function begin() {
  const { ctx, m } = view;
  Object.assign(state, { ...fresh(), key: state.key, setup: state.setup, screen: 'play', run: newRun(ctx, m), focus: 'game-h' });
  state.setup.started(ctx, m);
  music.start(ctx.progress.game(m).muted);
  view.render();
  announce(`Bắt đầu chạy.${state.run.lives === null ? '' : ` ${livesLabel(state.run.lives)}`}`);
}

function onClick(event) {
  const t = event.target.closest('button');
  if (!t || !view) return;
  const { run } = state;
  if (['game-start', 'game-again', 'daily-start', 'daily-replay'].includes(t.id)) begin();
  else if (t.id === 'game-home') { Object.assign(state, { screen: 'start', focus: 'game-h' }); view.render(); }
  else if (t.id === 'game-pause') pause();
  else if (t.id === 'game-resume') resume();
  else if (t.id === 'game-stop') { resume(); apply(stopRun(state.run)); }
  else if (t.id === 'game-sound') setMuted(!view.ctx.progress.game(view.m).muted);
  else if (t.id === 'game-go' && !state.paused) apply(go(run));
  else if (t.id === 'game-more') $('game-board').scrollTo({ top: $('game-board').scrollHeight, behavior: reduceMotion() ? 'auto' : 'smooth' });
  else if (t.id === 'game-to-maps') $('game-maps-title').scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' });
  else if (t.dataset.option && !state.paused) apply(choose(run, Number(t.dataset.option)));
}

function onChange(event) {
  const { ctx, m } = view;
  if (event.target.id === 'game-sound-pick') ctx.progress.game(m, { muted: !event.target.checked });
  else if (event.target.id === 'game-untimed') ctx.progress.game(m, { untimed: event.target.checked });
}

const STEER = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };

function onKey(event) {
  if (state.screen !== 'play' || !state.run || state.run.end || event.metaKey || event.ctrlKey || event.altKey || $('dlg')?.open) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === 'Escape' || key === 'p') {
    event.preventDefault();
    if (state.paused) resume();
    else pause();
    return;
  }
  if (key === 'm') { setMuted(!view.ctx.progress.game(view.m).muted); return; }
  if (state.paused && key === 'Tab') { event.preventDefault(); (document.activeElement.id === 'game-resume' ? $('game-stop') : $('game-resume')).focus(); return; }
  if (state.paused) return;
  if (STEER[key]) { event.preventDefault(); apply(steer(state.run, STEER[key])); return; }
  if (/^[1-4]$/.test(key)) { event.preventDefault(); apply(choose(state.run, Number(key))); return; }
  if (key === 'ArrowUp' || (key === ' ' && !event.target.closest?.('button, a'))) { event.preventDefault(); apply(go(state.run)); }
}

const onHidden = () => { if (document.hidden) pause(); };

let swipeFrom = null;
const onPointerDown = (event) => { swipeFrom = event.target.closest('.game-board, .game-more, .game-paused') ? null : event.clientX; };
/** A swipe across the road steers; on a touch screen a tap on the road is Đi ngay once an answer is picked for this question. */
function onPointerUp(event) {
  if (swipeFrom === null || state.paused) return;
  const dx = event.clientX - swipeFrom;
  swipeFrom = null;
  if (Math.abs(dx) >= SWIPE) apply(steer(state.run, Math.sign(dx)));
  else if (event.pointerType === 'touch' && state.run.picked !== null) apply(go(state.run));
}

const resizer = new ResizeObserver(() => { if (view) fit(); });

/** Bind the screen just rendered: called by the app after every render of the game page; `render` re-renders the page. */
export function mountGame(ctx, m, render) {
  const root = document.querySelector('.game');
  if (!root) return;
  const first = !view;
  const game = ctx.progress.game(m);
  view = { ctx, m, render, canvas: $('game-canvas'), buffer: view?.buffer ?? document.createElement('canvas'), rider: riderOf(game), boardBottom: 0, size: null };
  retheme();
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  if (first) {
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHidden);
    addEventListener('blur', pause);
  }
  resizer.disconnect();
  if (view.canvas) {
    resizer.observe(view.canvas);
    fit();
  }
  if (state.screen === 'play') {
    const field = $('game-field');
    field.addEventListener('pointerdown', onPointerDown);
    field.addEventListener('pointerup', onPointerUp);
    $('game-board').addEventListener('scroll', markHidden, { passive: true });
    if (state.run.phase === 'read' || state.run.phase === 'result') showBoard(state.run.phase === 'result' ? verdictOf(state.run) : null);
    if (state.paused) { state.paused = false; pause(); }
    if (!state.frame) {
      state.last = performance.now();
      state.frame = requestAnimationFrame(frame);
    }
  }
  const focus = state.focus;
  state.focus = null;
  if (focus) queueMicrotask(() => $(focus)?.focus());
}

/** Leaving the page: the run is dropped (answers already saved), the loop, sound and listeners stop. */
export function unmountGame() {
  if (!view) return;
  stopLoop();
  music.stop();
  resizer.disconnect();
  document.removeEventListener('keydown', onKey);
  document.removeEventListener('visibilitychange', onHidden);
  removeEventListener('blur', pause);
  unwall();
  view = null;
  state = fresh();
}

/** The page theme changed: the canvas takes the new gate colours and the map's day or night look. */
export function retheme() {
  const root = document.querySelector('.game');
  if (!view || !root) return;
  view.palette = readPalette(root);
  const dark = document.documentElement.dataset.theme === 'dark';
  view.theme = mapTheme(state.setup.map, dark);
  view.item = (g, item, t) => drawItem(g, state.setup.map, item, t, { dark, still: reduceMotion() });
  if (state.screen === 'start' && view.size) drawPreview();
}
