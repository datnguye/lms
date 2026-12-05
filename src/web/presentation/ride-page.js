import { isMotorbike } from '../business/catalog.js';
import { gameStats, selection } from '../business/game-unlocks.js';
import { rideBest, rideExercises, rideFaultRows, ridePassed, rideRecord, rideSpeeds, rideTrack, startRide, tickRide } from '../business/ride-sim.js';
import { carGlyph, courseSvg, motorbikeSvg, poseTransform } from './course-map.js';
import { ICON, esc, mmss, fmtNumber } from './format.js';
import { createGameMusic } from './game-music.js';
import { SIZE, drawGrid, riderGrid } from './game-sprites.js';

const LEVEL_NAMES = ['Chậm', 'Vừa', 'Nhanh'];
const VIEW_METRES = { motorbike: 9, car: 22 };
const AHEAD = 0.68;
const POP_MS = 1200;
const MAX_FRAME = 0.1;
const CELL = 0.06;
const NOSE = 0.95;
const KEYS = { arrowleft: -1, a: -1, arrowright: 1, d: 1 };
const PAUSE_KEYS = ['escape', 'p'];
const n = (v) => Number(v.toFixed(2));
const tracks = new Map();
const music = createGameMusic();
const offs = [];
const walled = [];
let session = null;

const $ = (id) => document.getElementById(id);
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const exerciseOf = (rule, no) => rule.exercises.find((e) => e.no === no);
const clock = (t) => mmss(Math.floor(t));
const pointsLabel = (points) => (points === null ? 'Đình chỉ' : `−${points}`);
const soundLabel = (on) => `${ICON.sound}<span class="lbl">Âm thanh</span>`.replace('<svg class="icon"', `<svg class="icon${on ? '' : ' off'}"`);
const radio = (name, value, checked, text) => `<label class="chip-radio"><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}> ${text}</label>`;

function trackOf(m, no) {
  const key = `${m.id} ${no}`;
  if (!tracks.has(key)) tracks.set(key, rideTrack(m.course, no));
  return tracks.get(key);
}

/** Sa hình mini `#/m/<id>/ride`: pick an exercise and a level (speed), then the driving view (hidden until **Bắt đầu lái**) and the result. */
export function rideView(ctx, m) {
  const nos = rideExercises(m.course);
  const back = `<p class="back-row"><a href="#/m/${m.id}/play">${ICON.back}Về trò chơi</a></p>`;
  if (!nos.length) return `${back}<section class="ride"><h1>Sa hình mini</h1><div class="empty">Module này chưa có sa hình để lái.</div></section>`;
  const rule = ctx.sim.rule(m);
  const game = ctx.progress.game(m);
  const best = rideBest(game.ride);
  const exercises = nos.map((no, i) => radio('ride-no', no, !i, `Bài ${no} · ${esc(exerciseOf(rule, no).short)}`)).join('');
  const levels = rideSpeeds(m.course).map((speed, i) => radio('ride-level', i + 1, !i, `${LEVEL_NAMES[i]} <span class="muted">${Math.round(speed * 3.6)} km/h</span>`)).join('');
  return `${back}<section class="ride" id="ride">
    <div id="ride-intro" class="ride-intro">
      <h1>Sa hình mini</h1>
      <p>Lái ${isMotorbike(m) ? 'xe máy' : 'ô tô'} qua một bài sa hình nhìn từ trên. Xe tự chạy đều ga, bạn chỉ lo tay lái: giữ <kbd>←</kbd> <kbd>→</kbd>, hay giữ nửa trái, nửa phải khung lái; thả ra là tay lái tự về thẳng.</p>
      <p>Bánh xe đè vạch trừ điểm mỗi lần đè mới, ra khỏi hình là đình chỉ. Đạt từ ${esc(rule.passMark)}/${esc(rule.start)} điểm như bài thi thật. Ở đây đè vạch không ai mắng, nên cứ thử.</p>
      ${best === null ? '' : `<p class="ride-best">Kỷ lục <b>${fmtNumber(best)}</b> điểm</p>`}
      <fieldset class="ride-pick"><legend>Bài</legend>${exercises}</fieldset>
      <fieldset class="ride-pick"><legend>Mức</legend>${levels}</fieldset>
      <p class="muted small">Chấm theo bảng lỗi sa hình của ${esc(rule.name)}.</p>
      <label class="game-switch"><input type="checkbox" role="switch" id="ride-sound-pick"${game.muted ? '' : ' checked'}><span>Âm thanh</span></label>
      <div class="row"><button class="primary" id="ride-start">${ICON.play}Bắt đầu lái</button></div>
    </div>
    <div id="ride-play" class="ride-play" hidden>
      <div class="ride-hud">
        <b class="ride-title" id="ride-title"></b>
        <span class="ride-score" id="ride-score"></span>
        <span class="ride-time" id="ride-time" role="timer" aria-label="Thời gian đã lái">0:00</span>
        <button class="btn-sm" id="ride-ghost" aria-pressed="true">${ICON.eye}<span class="lbl">Đường đi mẫu</span></button>
        <button class="btn-sm" id="ride-sound" aria-pressed="${!game.muted}">${soundLabel(!game.muted)}</button>
        <button class="btn-sm" id="ride-pause">${ICON.pause}<span class="lbl">Tạm dừng</span></button>
      </div>
      <div class="ride-stage ghost" id="ride-stage">
        <div id="ride-view"></div>
        <span class="ride-pad left" aria-hidden="true">${ICON.left}</span>
        <span class="ride-pad right" aria-hidden="true">${ICON.right}</span>
        <div class="ride-pops" id="ride-pops" aria-hidden="true"></div>
        <div class="ride-paused" id="ride-paused" role="dialog" aria-modal="true" aria-labelledby="ride-paused-h" hidden>
          <h2 id="ride-paused-h">Đang tạm dừng</h2>
          <button class="primary" id="ride-resume">${ICON.play}Chạy tiếp</button>
          <button id="ride-stop">${ICON.close}Dừng lái</button>
        </div>
      </div>
      <p class="muted small ride-help ride-touch">Giữ nửa trái hay nửa phải khung lái để lái.</p>
      <p class="muted small ride-help ride-keys">Giữ <kbd>←</kbd> <kbd>→</kbd> (hay <kbd>A</kbd> <kbd>D</kbd>) để lái, <kbd>P</kbd> hay <kbd>Esc</kbd> tạm dừng, <kbd>G</kbd> bật tắt đường đi mẫu, <kbd>M</kbd> âm thanh.</p>
    </div>
    <div id="ride-end" class="ride-end panel" hidden></div>
    <p class="sr-only" id="ride-live" aria-live="assertive"></p>
  </section>`;
}

/** The goat on the bike and outfit chosen at Gara, from above, nose along +x like the course glyphs (the trail behind). */
function riderImage(ctx, m) {
  const game = ctx.progress.game(m);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [SIZE.top.w, SIZE.top.h];
  drawGrid(canvas.getContext('2d'), riderGrid('top', selection(game.unlocks, gameStats(game))));
  const [w, h] = [SIZE.top.w * CELL, SIZE.top.h * CELL];
  return `<image class="ride-rider" href="${canvas.toDataURL()}" x="${n(-w / 2)}" y="${-NOSE}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none" transform="rotate(90)"/>`;
}

/** The course drawing with the camera group, the sample path (đường đi mẫu) and the vehicle at the origin, moved by `draw`. */
function stageSvg(ctx, m, track) {
  const label = `Sa hình mini: ${m.course.name}`;
  const moto = isMotorbike(m);
  const base = moto ? motorbikeSvg(m.course, label) : courseSvg(m.course, ctx.sim.roads(m), label);
  const ghost = `<path class="ride-ghost" d="M${track.points.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L')}"/>`;
  const vehicle = moto ? riderImage(ctx, m) : carGlyph(m.course.car, { x: 0, y: 0, h: 0 });
  return base
    .replace('class="course', 'class="course ride-svg')
    .replace(/(<svg[^>]*>)/, '$1<g id="ride-world">')
    .replace(/<\/svg>\s*$/, `${ghost}<g id="ride-car">${vehicle}</g></g></svg>`);
}

/** The viewBox: the shorter side of the stage spans VIEW_METRES; heading up, the vehicle sits low to see ahead. */
function fit() {
  const { svg, stage, track, rotate } = session;
  const { width, height } = stage.getBoundingClientRect();
  const k = VIEW_METRES[track.kind] / Math.max(1, Math.min(width, height));
  const [w, h] = [width * k, height * k];
  svg.setAttribute('viewBox', `${n(-w / 2)} ${n(rotate ? -h * AHEAD : -h / 2)} ${n(w)} ${n(h)}`);
}

function draw() {
  const { ride, world, car, rotate } = session;
  car.setAttribute('transform', poseTransform(ride));
  world.setAttribute('transform', `${rotate ? `rotate(${n(-(ride.h * 180) / Math.PI - 90)}) ` : ''}translate(${n(-ride.x)} ${n(-ride.y)})`);
  const time = clock(ride.t);
  if (session.time.textContent !== time) session.time.textContent = time;
  session.score.textContent = `${fmtNumber(ride.score)} điểm`;
}

const announce = (text) => { $('ride-live').textContent = text; };

function pop(fault) {
  const node = document.createElement('span');
  node.className = `ride-pop${fault.points === null ? ' stop' : ''}`;
  node.textContent = pointsLabel(fault.points);
  $('ride-pops').append(node);
  setTimeout(() => node.remove(), POP_MS);
  music.effect('wrong');
  announce(`${fault.text}: ${fault.points === null ? 'đình chỉ' : `trừ ${fault.points} điểm`}`);
}

function input() {
  const sides = [...session.pointers.values(), ...session.keys.values()];
  const left = sides.includes(-1);
  const right = sides.includes(1);
  document.querySelector('.ride-pad.left').classList.toggle('on', left);
  document.querySelector('.ride-pad.right').classList.toggle('on', right);
  return (right ? 1 : 0) - (left ? 1 : 0);
}

function frame(now) {
  const seconds = Math.min(MAX_FRAME, (now - session.last) / 1000);
  session.last = now;
  const before = session.ride.faults.length;
  session.ride = tickRide(session.ride, seconds, input());
  session.ride.faults.slice(before).forEach(pop);
  draw();
  if (session.ride.end) finish();
  else session.raf = requestAnimationFrame(frame);
}

function run() {
  session.last = performance.now();
  session.raf = requestAnimationFrame(frame);
}

/** While paused only the Đang tạm dừng box is live: everything around it, but the announcer, is inert. */
const unwall = () => walled.splice(0).forEach((node) => { node.inert = false; });

function showPaused(on) {
  unwall();
  if (on) {
    for (let node = $('ride-paused'); node !== document.body; node = node.parentElement) {
      walled.push(...[...node.parentElement.children].filter((sibling) => sibling !== node && !sibling.inert && !sibling.hasAttribute('aria-live')));
    }
    walled.forEach((node) => { node.inert = true; });
  }
  $('ride-paused').hidden = !on;
}

function pause() {
  if (!session?.ride || session.ride.end || session.paused) return;
  cancelAnimationFrame(session.raf);
  session.paused = true;
  session.keys.clear();
  session.pointers.clear();
  input();
  music.pause();
  showPaused(true);
  $('ride-resume').focus();
  announce('Đang tạm dừng');
}

function resume() {
  session.paused = false;
  music.resume();
  showPaused(false);
  $('ride-stage').focus();
  announce('Chạy tiếp');
  run();
}

function toggleGhost() {
  const on = $('ride-stage').classList.toggle('ghost');
  $('ride-ghost').setAttribute('aria-pressed', String(on));
  announce(on ? 'Hiện đường đi mẫu' : 'Ẩn đường đi mẫu');
}

function setMuted(muted) {
  const { ctx, m } = session;
  ctx.progress.game(m, { muted });
  music.mute(muted);
  $('ride-sound').setAttribute('aria-pressed', String(!muted));
  $('ride-sound').innerHTML = soundLabel(!muted);
  $('ride-sound-pick').checked = !muted;
  announce(muted ? 'Đã tắt tiếng' : 'Đã bật tiếng');
}

function begin(no, level) {
  const { ctx, m } = session;
  const track = trackOf(m, no);
  const rule = ctx.sim.rule(m);
  $('ride-view').innerHTML = stageSvg(ctx, m, track);
  const stage = $('ride-stage');
  stage.tabIndex = -1;
  Object.assign(session, {
    no, level, track, rule, ride: startRide(track, rule, level), paused: false, rotate: !reduceMotion(),
    stage, svg: stage.querySelector('svg'), world: $('ride-world'), car: $('ride-car'), time: $('ride-time'), score: $('ride-score'),
  });
  music.start(ctx.progress.game(m).muted);
  music.end();
  $('ride-title').textContent = `Bài ${no} · ${exerciseOf(rule, no).short}`;
  $('ride-pops').replaceChildren();
  showPaused(false);
  $('ride-intro').hidden = true;
  $('ride-end').hidden = true;
  $('ride-play').hidden = false;
  fit();
  draw();
  stage.focus({ preventScroll: true });
  stage.scrollIntoView({ block: 'nearest' });
  announce(`Bắt đầu bài ${no}. Giữ mũi tên trái, phải để lái.`);
  run();
}

function verdict(ride, passed) {
  if (ride.end === 'stopped') return `Đình chỉ: ${esc(ride.faults.at(-1).text.replace(/\.$/, ''))}. Ở bài thi thật là không đạt ngay.`;
  if (!passed) return `Dưới ${esc(ride.rule.passMark)} điểm: ở bài thi thật là không đạt.`;
  return ride.faults.length ? 'Qua bài. Lần sau giữ tay lái mềm hơn một chút là tròn điểm.' : 'Không đè vạch nào. Sát hạch viên cũng phải gật gù.';
}

/** Kết quả: Đạt or Không đạt and why, the score against the pass mark, the record, every fault in order. */
function finish() {
  const { ctx, m, ride, no } = session;
  const passed = ridePassed(ride);
  const saved = ctx.progress.game(m).ride;
  const record = rideRecord(saved, ride);
  if (record) ctx.progress.game(m, { ride: record });
  music.finale(passed ? 'right' : 'over');
  const best = rideBest(saved);
  const faults = rideFaultRows(ride.faults).map((f) => `<li><span>${esc(f.text)}${f.count > 1 ? ` ×${f.count}` : ''}</span><span class="num${f.points === null ? ' stop' : ''}">${pointsLabel(f.points)}</span><span class="muted small">${clock(f.t)}</span></li>`).join('');
  const end = $('ride-end');
  end.innerHTML = `<h1 id="ride-end-h" tabindex="-1" class="${passed ? 'ok' : 'bad'}">${passed ? '✓ Đạt' : '✕ Không đạt'} · Bài ${no} · ${esc(exerciseOf(ride.rule, no).short)}</h1>
    <p>${verdict(ride, passed)}</p>
    <p class="ride-total"><b>${fmtNumber(ride.score)}</b> điểm · đạt từ ${esc(ride.rule.passMark)} · ${clock(ride.t)}</p>
    ${record ? '<p>✓ Kỷ lục mới</p>' : best === null ? '' : `<p>Kỷ lục ${fmtNumber(best)} điểm</p>`}
    ${faults ? `<h3>Lỗi</h3><ol class="ride-faults">${faults}</ol>` : ''}
    <div class="row"><button class="primary" id="ride-again">${ICON.refresh}Lái lại</button><button id="ride-menu">${ICON.grid}Chọn bài khác</button><a class="btn" href="#/m/${m.id}/sim/${no}">${ICON.book}Thẻ bài ${no}</a></div>`;
  $('ride-play').hidden = true;
  end.hidden = false;
  $('ride-end-h').focus();
  announce(`${passed ? 'Đạt' : 'Không đạt'}, ${fmtNumber(ride.score)} điểm`);
}

function menu() {
  cancelAnimationFrame(session.raf);
  session.ride = null;
  session.paused = false;
  showPaused(false);
  music.stop();
  $('ride-play').hidden = true;
  $('ride-end').hidden = true;
  $('ride-intro').hidden = false;
  $('ride-start').focus();
}

function onClick(event) {
  const id = event.target.closest('button')?.id;
  if (id === 'ride-start') begin(Number(document.querySelector('input[name="ride-no"]:checked').value), Number(document.querySelector('input[name="ride-level"]:checked').value));
  else if (id === 'ride-again') begin(session.no, session.level);
  else if (id === 'ride-pause') pause();
  else if (id === 'ride-resume') resume();
  else if (id === 'ride-ghost') toggleGhost();
  else if (id === 'ride-sound') setMuted(!session.ctx.progress.game(session.m).muted);
  else if (id === 'ride-stop' || id === 'ride-menu') menu();
}

function onChange(event) {
  if (event.target.id === 'ride-sound-pick') setMuted(!event.target.checked);
}

const playing = () => session.ride && !session.ride.end && !session.paused && !$('dlg')?.open;

function onKeyDown(event) {
  const key = event.key.toLowerCase();
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (session.paused && session.ride && PAUSE_KEYS.includes(key)) {
    event.preventDefault();
    resume();
    return;
  }
  if (session.paused && key === 'tab') {
    event.preventDefault();
    const buttons = [...$('ride-paused').querySelectorAll('button')];
    buttons.at((buttons.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1)) % buttons.length).focus();
    return;
  }
  if (!playing()) return;
  if (key in KEYS) {
    event.preventDefault();
    session.keys.set(key, KEYS[key]);
  } else if (PAUSE_KEYS.includes(key)) {
    event.preventDefault();
    pause();
  } else if (key === 'g') toggleGhost();
  else if (key === 'm') setMuted(!session.ctx.progress.game(session.m).muted);
}

function onKeyUp(event) {
  session.keys.delete(event.key.toLowerCase());
}

function onPointer(event) {
  if (!playing()) return;
  if (event.type === 'pointerdown') event.target.setPointerCapture?.(event.pointerId);
  if (event.type === 'pointerdown' || (event.type === 'pointermove' && session.pointers.has(event.pointerId))) {
    const { left, width } = session.stage.getBoundingClientRect();
    session.pointers.set(event.pointerId, event.clientX < left + width / 2 ? -1 : 1);
  } else if (event.type !== 'pointermove') session.pointers.delete(event.pointerId);
}

function listen(target, type, handler) {
  target.addEventListener(type, handler);
  offs.push(() => target.removeEventListener(type, handler));
}

/** Wire the Sa hình mini page after `rideView` is in the DOM: clicks, ← → and touch steering, sound, pause when the tab hides or the window loses focus. */
export function mountRide(ctx, m) {
  unmountRide();
  const root = $('ride-intro')?.parentElement;
  if (!root) return;
  session = { ctx, m, ride: null, keys: new Map(), pointers: new Map() };
  listen(root, 'click', onClick);
  listen(root, 'change', onChange);
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) listen($('ride-stage'), type, onPointer);
  listen(document, 'keydown', onKeyDown);
  listen(document, 'keyup', onKeyUp);
  listen(document, 'visibilitychange', () => { if (document.hidden) pause(); });
  listen(window, 'blur', pause);
  listen(window, 'resize', () => { if (session.ride) fit(); });
}

/** True while a ride is on screen and not over: the app then leaves the page alone on a re-render. */
export const rideRunning = () => Boolean(session?.ride && !session.ride.end);

/** After the app swaps in a new header while the ride is paused: wall it off again like the rest; otherwise nothing. */
export function rewallRide() {
  if (session?.paused) showPaused(true);
}

/** Stop the ride, its sound and every listener (the route changed). */
export function unmountRide() {
  if (session) {
    cancelAnimationFrame(session.raf);
    music.stop();
  }
  unwall();
  offs.splice(0).forEach((off) => off());
  session = null;
}
