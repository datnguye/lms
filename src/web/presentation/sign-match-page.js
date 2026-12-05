import { PAIRS, bestOf, deal, flip, levels, record, scoreOf, settle, signPairs, tick } from '../business/sign-match.js';
import { ICON, esc, mmss } from './format.js';

const MISS_MS = 900;
const TURN_MS = 320;
const TICK_MS = 250;
const WIN_MS = 700;
const LONG_TEXT = 70;
const ARROWS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 'up', ArrowDown: 'down' };

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pairsOf = (m) => signPairs(m.questions);
const current = (ctx, m) => (ctx.ui.signs?.id === m.id ? ctx.ui.signs : null);
const saved = (ctx, m) => ctx.progress.game(m).signs;
const clock = (seconds) => mmss(Math.floor(seconds));
const imageOf = (ctx, m, pair) => ctx.imageUrl(ctx.catalog.base, m.bank ?? m.id, pair.image);
const pairById = (game, id) => game.pairs.find((pair) => pair.id === id);
const soundIcon = (on) => (on ? ICON.sound : ICON.sound.replace('<svg class="icon"', '<svg class="icon off"'));
const muteFace = (on) => `${soundIcon(on)}<span class="hide-sm">Âm thanh</span>`;

function bestLine(best) {
  return best ? `Kỷ lục: <b>${best.score}</b> điểm · ${clock(best.seconds)} · ${best.moves} lượt lật` : 'Chưa có kỷ lục';
}

function startHtml(ctx, m, open) {
  const signs = saved(ctx, m);
  return `<div class="sm-intro"><p class="lead">Lật hai thẻ một lượt: một <b>hình biển báo</b> và một <b>ý nghĩa</b> lấy nguyên văn từ đáp án đúng của bộ câu. Đúng cặp thì thẻ nằm ngửa, sai thì úp lại. Nhớ chỗ, ít lượt, nhanh tay là điểm cao.</p>
    <p class="muted small">100 điểm mỗi cặp, trừ 10 mỗi lượt lật hụt và 1 mỗi giây. Trò này không tính vào tiến độ ôn thi.</p></div>
    <ul class="sm-levels">${PAIRS.map((n, i) => {
      const level = i + 1;
      const ready = open.includes(level);
      return `<li class="sm-level"><button class="${level === 1 ? 'primary' : ''}" data-sm-level="${level}" ${ready ? '' : 'disabled'}>${ICON.grid}Mức ${level} · ${n} cặp</button><span class="muted small">${ready ? bestLine(bestOf(signs, level)) : `Cần ${n} câu biển báo`}</span></li>`;
    }).join('')}</ul>`;
}

function frontHtml(ctx, m, game, index) {
  const card = game.cards[index];
  const pair = pairById(game, card.id);
  const matched = game.matched.includes(card.id);
  if (card.face === 'text') return `<span class="sm-text${pair.text.length > LONG_TEXT ? ' sm-long' : ''}">${esc(pair.text)}</span>`;
  return `<img class="sm-img" crossorigin="anonymous" src="${imageOf(ctx, m, pair)}" alt="${matched ? esc(pair.text) : 'Hình biển báo, chưa ghép'}">`;
}

const isUp = (game, index) => game.open.includes(index) || game.matched.includes(game.cards[index].id);

function cardHtml(ctx, m, game, index) {
  const up = isUp(game, index);
  const matched = game.matched.includes(game.cards[index].id);
  return `<li><button class="sm-card ${up ? 'up' : ''} ${matched ? 'matched' : ''}" data-sm-card="${index}" ${matched ? 'aria-disabled="true"' : ''}>
    <span class="sm-face sm-back" ${up ? 'aria-hidden="true"' : ''}><span class="sm-mark" aria-hidden="true">?</span><span class="sr-only">Thẻ ${index + 1}, úp</span></span>
    <span class="sm-face sm-front" ${up ? '' : 'aria-hidden="true"'}>${up ? `${matched ? '<span class="sm-tick" aria-hidden="true">✓</span>' : ''}${frontHtml(ctx, m, game, index)}` : ''}</span></button></li>`;
}

function statsHtml(game, muted) {
  return `<div class="sm-bar"><span class="tag">Mức ${game.level}</span>
    <span><span class="hide-sm">Đã ghép </span><b id="sm-matched">${game.matched.length}/${game.pairs.length}</b> cặp</span>
    <span>Lượt lật <b id="sm-moves">${game.moves}</b></span>
    <span>${ICON.clock}<b id="sm-clock" role="timer" aria-label="Thời gian">${clock(game.seconds)}</b></span>
    <button class="btn-sm" id="sm-mute" aria-label="Âm thanh" aria-pressed="${!muted}" aria-keyshortcuts="M">${muteFace(!muted)}</button></div>`;
}

/** The full text of each open, unmatched text card, for the line above the grid on a phone. */
const openTextHtml = (game) => game.open.map((i) => game.cards[i]).filter((c) => c.face === 'text' && !game.matched.includes(c.id)).map((c) => `<p class="sm-open-text">${esc(pairById(game, c.id).text)}</p>`).join('');

function boardHtml(ctx, m, game) {
  const muted = ctx.progress.game(m).muted;
  return `${statsHtml(game, muted)}<div class="sm-open" aria-hidden="true">${openTextHtml(game)}</div><ol class="sm-grid sm-n${game.cards.length}" aria-label="Các thẻ, ${game.cards.length} thẻ">${game.cards.map((_, i) => cardHtml(ctx, m, game, i)).join('')}</ol>
    <p class="muted small sm-help">Phím mũi tên để đi giữa các thẻ, Enter hoặc Space để lật, M để tắt tiếng.</p>
    <div class="row"><button id="sm-quit">${ICON.back}Chọn mức khác</button></div>`;
}

function verdict(game) {
  const misses = game.moves - game.matched.length;
  if (!misses) return 'Không hụt lượt nào: mắt tinh như camera phạt nguội.';
  if (misses <= game.pairs.length / 2) return 'Ít hụt lắm. Biển báo giờ đã quen mặt rồi.';
  return 'Hơi nhiều lượt hụt, nhưng con dê cũng phải lật mấy lần mới nhớ đường về chuồng.';
}

function endHtml(ctx, m, game, open) {
  const state = current(ctx, m);
  const best = bestOf(saved(ctx, m), game.level);
  const next = open.includes(game.level + 1);
  return `<section class="sm-end" aria-labelledby="sm-done"><h2 id="sm-done" tabindex="-1">✓ Ghép xong ${game.pairs.length} cặp</h2>
    <p>${verdict(game)}</p>
    <dl class="sm-result"><div><dt>Thời gian</dt><dd>${clock(game.seconds)}</dd></div><div><dt>Lượt lật</dt><dd>${game.moves}</dd></div><div><dt>Điểm</dt><dd>${scoreOf(game)}</dd></div></dl>
    <p>${state.best ? `<span class="sm-record"><span class="tag ok">★ Kỷ lục mới</span>${state.previous ? ` (trước: ${state.previous.score} điểm)` : ''}</span>` : `${bestLine(best)} (mức ${game.level})`}</p>
    <ul class="sm-pairs" aria-label="Các cặp vừa ghép">${game.pairs.map((pair) => `<li><img crossorigin="anonymous" src="${imageOf(ctx, m, pair)}" alt=""><span>${esc(pair.text)} <span class="muted small">Câu ${pair.id}</span></span></li>`).join('')}</ul>
    <div class="row"><button class="${next ? '' : 'primary'}" data-sm-level="${game.level}">${ICON.refresh}Chơi lại</button>${next ? `<button class="primary" data-sm-level="${game.level + 1}">${ICON.up}Lên mức ${game.level + 1}</button>` : ''}<button id="sm-quit">${ICON.grid}Chọn mức khác</button></div></section>`;
}

function innerHtml(ctx, m) {
  const open = levels(pairsOf(m));
  const state = current(ctx, m);
  if (!state) return startHtml(ctx, m, open);
  return state.game.done ? endHtml(ctx, m, state.game, open) : boardHtml(ctx, m, state.game);
}

/** Ghép biển báo `#/m/<id>/signs`: the level pick, the board or the end screen, from the game kept in `ctx.ui.signs`. */
export function signsView(ctx, m) {
  const head = `<p class="back-row"><a href="#/m/${m.id}/play">${ICON.back}Về trò chơi</a></p><h1 class="sm-title">Ghép biển báo · ${esc(m.short)}</h1>`;
  if (!levels(pairsOf(m)).length) return `${head}<div class="empty">Module này chưa đủ câu biển báo có hình để ghép.</div>`;
  return `${head}<section id="signs" class="sm-frame" aria-label="Ghép biển báo">${innerHtml(ctx, m)}</section>`;
}

/** Lật, đúng cặp, hụt and xong ván as one-shot Web Audio notes; `rest` lets the context sleep once the last sound has played. */
function createSfx() {
  let audio = null;
  let sleep = 0;
  const note = (freq, at, length, type = 'square', gain = 0.05) => {
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.currentTime + at);
    amp.gain.setValueAtTime(gain, audio.currentTime + at);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + at + length);
    osc.connect(amp).connect(audio.destination);
    osc.start(audio.currentTime + at);
    osc.stop(audio.currentTime + at + length + 0.02);
  };
  const SOUNDS = {
    open: () => note(660, 0, 0.06),
    match: () => { note(784, 0, 0.09); note(1047, 0.09, 0.14); },
    miss: () => note(196, 0, 0.18, 'triangle', 0.08),
    win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.11, 0.16)),
  };
  return {
    play(kind) {
      clearTimeout(sleep);
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      SOUNDS[kind]();
    },
    rest(afterMs) {
      clearTimeout(sleep);
      if (audio) sleep = setTimeout(() => audio.suspend(), afterMs);
    },
  };
}

const sfx = createSfx();

/** Columns of the grid as laid out now, for the arrow keys. */
const columns = (grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length;

/** Start the Ghép biển báo controller on the page `signsView` drew: clicks, keys, the clock and sounds. Returns the stop function. */
export function mountSigns(ctx, m) {
  const root = document.getElementById('signs');
  if (!root) return () => {};
  let missTimer = 0;
  let last = performance.now();
  const live = (text) => { document.getElementById('live').textContent = text; };
  const muted = () => ctx.progress.game(m).muted;
  const play = (kind) => { if (!muted()) sfx.play(kind); };
  const game = () => current(ctx, m)?.game;
  const keep = (next, extra = {}) => { ctx.ui.signs = { ...current(ctx, m), id: m.id, ...extra, game: next }; };
  const paint = (focus) => {
    root.innerHTML = innerHtml(ctx, m);
    root.querySelector(focus)?.focus();
  };

  const turnCard = (index) => {
    const g = game();
    const old = root.querySelector(`[data-sm-card="${index}"]`);
    const holder = document.createElement('ol');
    holder.innerHTML = cardHtml(ctx, m, g, index);
    const fresh = holder.querySelector('button');
    const closing = !isUp(g, index);
    old.className = fresh.className;
    old.toggleAttribute('aria-disabled', fresh.hasAttribute('aria-disabled'));
    const [back, front] = old.querySelectorAll('.sm-face');
    const [newBack, newFront] = fresh.querySelectorAll('.sm-face');
    back.replaceWith(newBack);
    if (!closing) { front.replaceWith(newFront); return; }
    front.setAttribute('aria-hidden', 'true');
    setTimeout(() => { if (!isUp(game() ?? g, index)) front.replaceChildren(); }, reduceMotion() ? 0 : TURN_MS);
  };
  const syncBar = (g) => {
    root.querySelector('#sm-matched').textContent = `${g.matched.length}/${g.pairs.length}`;
    root.querySelector('#sm-moves').textContent = g.moves;
    root.querySelector('.sm-open').innerHTML = openTextHtml(g);
  };

  const turnBack = () => {
    clearTimeout(missTimer);
    const before = game();
    if (!before || before.open.length !== 2) return;
    keep(settle(before));
    before.open.forEach(turnCard);
    syncBar(game());
  };

  const finish = (g) => {
    const previous = bestOf(saved(ctx, m), g.level);
    const { signs, best } = record(saved(ctx, m), g);
    ctx.progress.game(m, { signs });
    keep(g, { best, previous });
    play('win');
    sfx.rest(WIN_MS);
    paint('#sm-done');
    live(`Ghép xong ${g.pairs.length} cặp trong ${clock(g.seconds)}, ${g.moves} lượt lật, ${scoreOf(g)} điểm${best ? ', kỷ lục mới' : ''}.`);
  };

  const onCard = (index) => {
    const before = game();
    const next = flip(before, index);
    if (next === before) return;
    clearTimeout(missTimer);
    keep(next);
    new Set([...before.open, index]).forEach(turnCard);
    syncBar(next);
    const card = next.cards[index];
    const text = card.face === 'text' ? pairById(next, card.id).text : 'hình biển báo';
    if (next.done) { finish(next); return; }
    play(next.last);
    if (next.last === 'match') live(`Đúng cặp: ${pairById(next, card.id).text} Đã ghép ${next.matched.length}/${next.pairs.length} cặp.`);
    else if (next.last === 'miss') { live(`Thẻ ${index + 1}: ${text}. Không khớp, hai thẻ sẽ úp lại.`); missTimer = setTimeout(turnBack, MISS_MS); }
    else live(`Thẻ ${index + 1}: ${text}.`);
  };

  const start = (level) => {
    clearTimeout(missTimer);
    const next = deal(pairsOf(m), level, Math.random);
    next.pairs.forEach((pair) => Object.assign(new Image(), { crossOrigin: 'anonymous', src: imageOf(ctx, m, pair) }));
    keep(next, { best: false });
    paint('[data-sm-card="0"]');
    live(`Mức ${level}: ${next.cards.length} thẻ, ${next.pairs.length} cặp. Lật thẻ đầu tiên để bắt đầu tính giờ.`);
  };

  const toggleMute = () => {
    const now = ctx.progress.game(m, { muted: !muted() }).muted;
    const button = root.querySelector('#sm-mute');
    if (button) { button.setAttribute('aria-pressed', String(!now)); button.innerHTML = muteFace(!now); }
    live(now ? 'Đã tắt tiếng' : 'Đã bật tiếng');
  };

  const onClick = (event) => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.dataset.smCard) onCard(Number(target.dataset.smCard));
    else if (target.dataset.smLevel) start(Number(target.dataset.smLevel));
    else if (target.id === 'sm-mute') toggleMute();
    else if (target.id === 'sm-quit') { clearTimeout(missTimer); ctx.ui.signs = null; paint('[data-sm-level="1"]'); }
  };

  const onKey = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key.toLowerCase() === 'm' && root.querySelector('#sm-mute')) { event.preventDefault(); toggleMute(); return; }
    const step = ARROWS[event.key];
    const at = event.target.dataset?.smCard;
    if (!step || at === undefined) return;
    event.preventDefault();
    const grid = root.querySelector('.sm-grid');
    const cols = columns(grid);
    const delta = step === 'up' ? -cols : step === 'down' ? cols : step;
    root.querySelector(`[data-sm-card="${Number(at) + delta}"]`)?.focus();
  };

  const onTick = () => {
    const now = performance.now();
    const seconds = (now - last) / 1000;
    last = now;
    const g = game();
    if (!g || document.hidden) return;
    const next = tick(g, seconds);
    if (next === g) return;
    keep(next);
    const shown = root.querySelector('#sm-clock');
    if (shown) shown.textContent = clock(next.seconds);
  };

  if (game()?.open.length === 2) missTimer = setTimeout(turnBack, MISS_MS);
  const timer = setInterval(onTick, TICK_MS);
  root.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  return () => {
    sfx.rest(0);
    clearInterval(timer);
    clearTimeout(missTimer);
    root.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey);
  };
}
