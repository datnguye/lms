import { driveClock, playDrive, startDrive, tickSeconds } from '../business/drive.js';
import { courseSvg } from './course-map.js';
import { ICON, esc, mmss } from './format.js';
import { pointsText } from './sim-page.js';
import { createSound } from './sound.js';

/** Thi sa hình tự động `#/m/<id>/sim/drive`: the instrument strip, the stage (3D through drive-3d.js, else 2D from above), the step panel, sound, pause. `sound` is the one Âm thanh máy chấm of the app. */

const CAMS = [['chase', 'Sau xe'], ['cabin', 'Trong xe'], ['top', 'Trên cao']];
const THREE_MODULE = new URL('./drive-3d.js', import.meta.url).href;
const THREE_FILES = [THREE_MODULE, new URL('../vendor/three/', import.meta.url).href];
const VIEW_2D = [36, 22];
const RPM_RED = 4000;
const RPM_MAX = 6000;
const WHEEL_SVG = '<svg class="ck-wheel" viewBox="-100 -100 200 200" aria-hidden="true"><g class="rot"><circle r="86" fill="none" stroke="#1c1715" stroke-width="20"/><path d="M-80 -33 A86 86 0 0 1 80 -33" fill="none" stroke="#4a413b" stroke-width="3" stroke-linecap="round"/><circle r="86" fill="none" stroke="#4a413b" stroke-width="1.2" stroke-dasharray="3 5" opacity=".9"/><circle r="95.5" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.5"/><path d="M-28 6 C-50 4 -70 0 -82 -4 L-80 22 C-62 22 -44 28 -30 34 Z M28 6 C50 4 70 0 82 -4 L80 22 C62 22 44 28 30 34 Z M-16 34 L16 34 L12 80 L-12 80 Z" fill="#231d1a" stroke="#060505" stroke-width="1"/><circle r="34" fill="#2a2420" stroke="#060505" stroke-width="1.5"/><ellipse rx="13" ry="9" fill="none" stroke="#9aa0a6" stroke-width="2.4"/><circle cx="-56" cy="12" r="4" fill="#3b322d"/><circle cx="56" cy="12" r="4" fill="#3b322d"/><rect x="-5" y="-97" width="10" height="16" rx="2" fill="#e8553f"/></g></svg>';

export const sound = createSound({ rate: () => (drive?.state.speed === 2 ? 1.5 : 1.1) });
let drive = null;
let cam = 'chase';
let three = null;
let threeFailed = false;
let webgl2 = null;
let view = null;
const minimaps = new Map();

const $ = (id) => document.getElementById(id);
const announce = (text) => { $('live').textContent = text; };
const isTouch = () => matchMedia('(max-width: 900px), (pointer: coarse)').matches;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const camLabel = (id) => CAMS.find(([k]) => k === id)[1];

/** WebGL 2 once per page load, releasing the probe context so it never counts against the browser's limit. */
function hasWebgl2() {
  if (webgl2 === null) {
    const gl = document.createElement('canvas').getContext('webgl2');
    webgl2 = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return webgl2;
}

const uses3d = () => hasWebgl2() && !threeFailed;

/** drive-3d.js calls this once it has loaded three.js. */
export function register3d(api) {
  three = api;
  if (drive) mountDrive();
}

/** Only this page needs three.js: load drive-3d.js (static imports inside) with a module script the first time; failing to fetch or to run it means 2D. */
function load3d() {
  if (document.querySelector(`script[src="${THREE_MODULE}"]`)) return;
  window.addEventListener('error', (event) => {
    if (!three && THREE_FILES.some((url) => event.filename?.startsWith(url))) fall2d();
  });
  const script = document.createElement('script');
  script.type = 'module';
  script.src = THREE_MODULE;
  script.onerror = fall2d;
  document.head.append(script);
}

function newDrive(ctx, m) {
  const rule = ctx.sim.rule(m);
  const plan = ctx.sim.plan(m, ctx.sim.gearbox(m), rule.id);
  const clips = Object.fromEntries(ctx.sim.voice(ctx.catalog.base, m).map((clip) => [clip.id, clip]));
  const lines = Object.fromEntries(Object.values(clips).map((clip) => [clip.id, clip.text]));
  return { ctx, m, rule, plan, clips, lines, state: { ...startDrive(plan), heard: lines.welcome ?? null }, paused: false, last: 0, raf: 0, wake: null, shown: {} };
}

function say(id) {
  if (drive.clips[id]) sound.say(drive.clips[id]);
}

function lampsHtml(run) {
  return [[run.belt, `${run.belt ? '✓' : '✕'} Dây`], [run.left, `${ICON.left}Trái`, true], [run.right, `Phải${ICON.right}`, true], [run.hazardOn, '⚠ Khẩn cấp', true], [run.handbrake, `${ICON.parking}Phanh tay`], [run.engine, `${run.engine ? '✓' : '✕'} Máy`]]
    .map(([on, text, blink]) => `<li class="${on ? `on${blink ? ' blink' : ''}` : 'off'}">${text}</li>`).join('');
}

function hudHtml(auto) {
  const { rule, plan, state } = drive;
  const { no, left } = driveClock(plan, rule, state);
  const exercise = rule.exercises.find((e) => e.no === no);
  return `<div class="hud" role="group" aria-label="Đồng hồ thiết bị">
    <div class="hud-cell score"><span class="hud-k">Điểm</span><b>${rule.start}</b></div>
    <div class="hud-cell ex"><span class="hud-k">Bài <span id="hud-no">${no}</span>/${rule.exercises.length}</span><b class="ex-full" id="hud-ex">${esc(exercise.name)}</b><b class="ex-short" id="hud-ex-short">${esc(exercise.short)}</b></div>
    <div class="hud-cell"><span class="hud-k">Còn</span><b class="timer-sm" role="timer" id="hud-timer" aria-label="Thời gian còn lại ${mmss(left)}">${ICON.clock}<span id="hud-time">${mmss(left)}</span></b><span class="hud-sub" id="hud-ex-time"></span></div>
    <div class="hud-cell" id="hud-speed-cell"><span class="hud-k">Tốc độ</span><b><span id="hud-speed">0</span> km/h</b></div>
    <div class="hud-cell gearc"><span class="hud-k">Số</span><b class="gear" id="hud-gear">${esc(state.run.gear)}</b></div>
    <div class="hud-cell wheelc"><span class="hud-k">Vô lăng</span><span class="wheel-row"><svg class="mini-wheel" id="hud-wheel" viewBox="-12 -12 24 24" aria-hidden="true"><circle r="9.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M-9 1 -3 2 M9 1 3 2 M0 3 0 9" stroke="currentColor" stroke-width="2"/><rect x="-1.2" y="-11.5" width="2.4" height="3.4" fill="var(--bad)"/></svg><b id="hud-turns">Thẳng</b></span></div>
    ${auto ? '' : `<div class="hud-cell clutchc"><span class="hud-k">Côn</span><span class="clutch-bar" aria-hidden="true"><i id="hud-clutch"></i><em></em></span><b id="hud-clutch-t">Nhả</b></div>
    <div class="hud-cell rpm"><span class="hud-k">Vòng tua</span><b id="hud-rpm">0</b><span class="rpm-bar" aria-hidden="true"><i id="hud-rpm-bar"></i><em style="left:${(RPM_RED / RPM_MAX) * 100}%"></em></span></div>`}
    <ul class="lamps" id="hud-lamps" aria-label="Đèn báo">${lampsHtml(state.run)}</ul>
  </div>`;
}

function pedalPanel(auto) {
  const bar = (id, label) => `<span class="pf ${id}" id="pf-${id}"><i></i><b>${label}</b></span>`;
  return `<div class="pedals-float">${auto ? '' : bar('clutch', 'Côn')}${bar('brake', 'Phanh')}${bar('gas', 'Ga')}</div>
    <div class="pf-row"><span class="pf-gear" id="pf-gear"></span><span class="pf-hb" id="pf-hb">${ICON.parking}Phanh tay</span></div>`;
}

function dial(id, label, max, step) {
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => {
    const a = ((-120 + (i * step * 240) / max) * Math.PI) / 180;
    const [sx, cy] = [Math.sin(a), -Math.cos(a)];
    return `<line x1="${sx * 34}" y1="${cy * 34}" x2="${sx * 40}" y2="${cy * 40}" stroke="#f1e8dc" stroke-width="2"/><text x="${sx * 26}" y="${cy * 26 + 3}" font-size="8" fill="#f1e8dc" text-anchor="middle">${id === 'ck-rpm' ? (i * step) / 1000 : i * step}</text>`;
  }).join('');
  return `<g>${ticks}<text y="20" font-size="7" fill="#b9aa9a" text-anchor="middle">${label}</text><g id="${id}"><line y1="4" y2="-36" stroke="#e8553f" stroke-width="2.5"/></g><circle r="4" fill="#e8553f"/></g>`;
}

function cockpitHtml() {
  return `<div class="cockpit" aria-hidden="true">
    <svg class="ck-frame" viewBox="0 0 1000 600" preserveAspectRatio="none">
      <defs>
        <linearGradient id="ck-dash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a332e"/><stop offset=".08" stop-color="#26201d"/><stop offset=".5" stop-color="#1a1614"/><stop offset="1" stop-color="#0d0b0a"/></linearGradient>
        <linearGradient id="ck-pillar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#14110f"/><stop offset=".7" stop-color="#2a2420"/><stop offset="1" stop-color="#3a332e"/></linearGradient>
        <linearGradient id="ck-pillar-r" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#14110f"/><stop offset=".7" stop-color="#2a2420"/><stop offset="1" stop-color="#3a332e"/></linearGradient>
        <linearGradient id="ck-roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2521"/><stop offset="1" stop-color="#3d3530"/></linearGradient>
        <linearGradient id="ck-vent" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0908"/><stop offset="1" stop-color="#1e1a17"/></linearGradient>
      </defs>
      <path d="M0 0 H1000 V36 Q500 62 0 36 Z" fill="url(#ck-roof)"/><path d="M60 40 Q500 66 940 40" stroke="#4b423c" stroke-width="2" fill="none"/>
      <path d="M0 0 L98 0 L42 600 L0 600 Z" fill="url(#ck-pillar)"/><path d="M98 0 L42 600" stroke="#51473f" stroke-width="2.5"/>
      <path d="M1000 0 L902 0 L958 600 L1000 600 Z" fill="url(#ck-pillar-r)"/><path d="M902 0 L958 600" stroke="#51473f" stroke-width="2.5"/>
      <path d="M0 466 Q500 418 1000 466 V600 H0 Z" fill="url(#ck-dash)"/>
      <path d="M0 466 Q500 418 1000 466" stroke="#5a4f47" stroke-width="3" fill="none"/><path d="M0 472 Q500 425 1000 472" stroke="#000" stroke-opacity=".5" stroke-width="2" fill="none"/>
      <path d="M0 540 Q500 505 1000 540" stroke="#2f2925" stroke-width="2" fill="none"/>
      <g><rect x="92" y="486" width="92" height="40" rx="12" fill="url(#ck-vent)" stroke="#3a332e" stroke-width="2"/><path d="M100 496 H176 M100 506 H176 M100 516 H176" stroke="#2c2622" stroke-width="3"/></g>
      <g><rect x="816" y="486" width="92" height="40" rx="12" fill="url(#ck-vent)" stroke="#3a332e" stroke-width="2"/><path d="M824 496 H900 M824 506 H900 M824 516 H900" stroke="#2c2622" stroke-width="3"/></g>
      <g><rect x="548" y="470" width="128" height="34" rx="9" fill="url(#ck-vent)" stroke="#3a332e" stroke-width="2"/><path d="M556 480 H668 M556 488 H668 M556 496 H668" stroke="#2c2622" stroke-width="2.5"/></g>
      <rect x="556" y="512" width="112" height="56" rx="8" fill="#0b0a09" stroke="#3a332e" stroke-width="2"/><rect x="564" y="519" width="96" height="28" rx="4" fill="#132029"/><path d="M572 533 H620" stroke="#4cc3e8" stroke-opacity=".5" stroke-width="3"/>
      <path d="M604 552 L612 562 H596 Z" fill="none" stroke="#e8553f" stroke-width="2.4"/><circle cx="578" cy="558" r="5" fill="#26201d" stroke="#4b423c"/><circle cx="646" cy="558" r="5" fill="#26201d" stroke="#4b423c"/>
    </svg>
    <div class="ck-mirror rear"><div id="m-rear"></div></div>
    <div class="ck-mirror side left"><div id="m-left"></div></div>
    <div class="ck-mirror side right"><div id="m-right"></div></div>
    <svg class="ck-cluster" viewBox="-100 -48 200 70"><rect x="-100" y="-48" width="200" height="70" rx="18" fill="#0f0d0c" stroke="#3b322d"/><g transform="translate(-48 0)">${dial('ck-speed', 'km/h', 120, 20)}</g><g transform="translate(48 0)">${dial('ck-rpm', 'x1000 v/p', 7000, 1000)}</g><text id="ck-gear" y="12" font-size="14" font-weight="800" fill="#f3c9a0" text-anchor="middle"></text></svg>
    ${WHEEL_SVG}
  </div>`;
}

function guideHtml(no) {
  const { ctx, m, rule } = drive;
  const card = ctx.sim.guide(m, rule.id, no);
  return `<div class="ex-guide"><p class="ex-guide-h"><span class="ex-no" aria-hidden="true">${no}</span><b>Bài ${no} · ${esc(card.name)}</b>${card.limit ? `<span class="muted">${ICON.clock}${card.limit}</span>` : ''}</p>
    <ol>${card.steps.map((text) => `<li>${esc(text)}</li>`).join('')}</ol>
    <p class="muted ex-guide-f">Lỗi hay gặp: ${card.faults.map((f) => `${esc(f.text)} (${pointsText(f)})`).join('; ')}</p></div>`;
}

function panelParts() {
  const { m, plan, state } = drive;
  const total = plan.steps.length;
  if (state.run.done) {
    return {
      title: 'Thi sa hình tự động',
      body: `<p class="tut-now">✓ Xe đã thi trọn ${plan.course.order.length} bài.</p><p class="muted">Giờ hãy tập trên xe gắn cảm biến thật ở sân tập để quen tiếng tính tong, tiếng tút và cảm giác căn vạch.</p>`,
      tools: `<button id="demo-again">Xem lại</button><a class="btn primary" href="#/m/${m.id}/sim">Về sa hình</a>`,
    };
  }
  const caption = state.step === null ? '' : plan.steps[state.step].text;
  return {
    title: `Thi sa hình tự động · Bước ${Math.min((state.step ?? 0) + 1, total)}/${total}`,
    body: `${state.heard ? `<p class="heard">${ICON.sound}<span>${esc(state.heard)}</span></p>` : ''}<p class="tut-now">${esc(caption)}</p>${guideHtml(state.guide)}`,
    tools: `<button id="demo-speed" aria-pressed="${state.speed === 2}">Tốc độ ×${state.speed}</button>${uses3d() ? '<span class="muted demo-hint">Đổi góc nhìn bằng nút trên cùng</span>' : ''}`,
  };
}

function stageHtml(auto) {
  const { m, ctx } = drive;
  const is3d = uses3d();
  const shownCam = is3d ? cam : 'chase';
  if (!minimaps.has(m.id)) minimaps.set(m.id, courseSvg(m.course, ctx.sim.roads(m), `Sơ đồ sân: ${m.course.name}`));
  const panel = panelParts();
  return `<div class="stage">
    <div class="stage-view" id="stage-view"></div>
    ${shownCam === 'cabin' ? cockpitHtml() : `<div class="wheel-float" aria-hidden="true">${WHEEL_SVG}<span id="wf-turns">Thẳng</span>${pedalPanel(auto)}</div>`}
    ${shownCam === 'top' ? '<p class="gaps" id="gaps"></p><p class="guide-key"><span class="gk f">━</span> đường bánh trước <span class="gk r">┅</span> đường bánh sau (theo góc lái)</p>' : ''}
    <div class="stage-tools"><button id="drive-pause" class="icon-btn" aria-label="Tạm dừng (Esc)" title="Tạm dừng (Esc)">${ICON.pause}</button><button id="drive-sound" class="icon-btn" aria-pressed="${!sound.muted()}" aria-label="Âm thanh máy chấm (M)" title="Âm thanh máy chấm (M)">${sound.muted() ? ICON.mute : ICON.sound}</button><div class="cams" role="group" aria-label="Góc nhìn (C)"${is3d ? '' : ' hidden'}>${CAMS.map(([k, l]) => `<button class="tool-btn" data-cam="${k}" aria-pressed="${cam === k}">${l}</button>`).join('')}</div></div>
    <div class="minimap" aria-hidden="true">${minimaps.get(m.id)}<span class="mm-car" id="mm-car"></span></div>
    <p class="toast" id="drive-toast" aria-hidden="true" hidden></p>
    <div class="hazard-alert" id="drive-hazard" role="alert"></div>
    <section class="tutorial demo" aria-labelledby="demo-h"><h2 id="demo-h">${panel.title}</h2><div id="demo-body">${panel.body}</div><div class="row" id="demo-tools">${panel.tools}</div></section>
  </div>`;
}

function driveBody() {
  const auto = drive.plan.gearbox === 'automatic';
  return `<h1 class="sr-only">Thi sa hình tự động · ${esc(drive.m.short)}</h1>${hudHtml(auto)}${stageHtml(auto)}`;
}

/** The page body; starts a run on the first visit (the examiner greets). */
export function driveView(ctx, m) {
  if (drive?.m !== m) {
    drive = newDrive(ctx, m);
    say('welcome');
  }
  return driveBody();
}

function patchPanel(stepChanged) {
  const panel = panelParts();
  $('demo-h').textContent = panel.title;
  $('demo-body').innerHTML = panel.body;
  if (stepChanged) $('demo-body').closest('.tutorial').scrollTop = 0;
  const focused = document.activeElement?.id;
  if (drive.shown.done !== drive.state.run.done) $('demo-tools').innerHTML = panel.tools;
  if (focused && !$(focused)) $('demo-tools').querySelector('button')?.focus();
  drive.shown.done = drive.state.run.done;
}

function patchAlerts() {
  const { state } = drive;
  const toast = $('drive-toast');
  toast.hidden = !state.toast;
  toast.textContent = state.toast ?? '';
  const hazard = state.run.hazard;
  if (Boolean($('drive-hazard').firstChild) !== hazard) {
    $('drive-hazard').innerHTML = hazard ? '<span class="hz-light" aria-hidden="true"></span><b>Còi hú: tình huống nguy hiểm</b><span>Phanh dừng · bật đèn khẩn cấp · nghe tiếng tút thì tắt rồi đi tiếp</span>' : '';
  }
}

function setText(id, text) {
  const el = $(id);
  if (el && el.textContent !== text) el.textContent = text;
}

function setStyle(id, key, value) {
  const el = $(id);
  if (el && el.style[key] !== value) el.style[key] = value;
}

function patchHud() {
  const { ctx, m, rule, plan, state } = drive;
  const { run } = state;
  const { no, left, exerciseLeft } = driveClock(plan, rule, state);
  const exercise = rule.exercises.find((e) => e.no === no);
  setText('hud-no', String(no));
  setText('hud-ex', exercise.name);
  setText('hud-ex-short', exercise.short);
  setText('hud-time', mmss(left));
  if (drive.shown.left !== left) {
    $('hud-timer').setAttribute('aria-label', `Thời gian còn lại ${mmss(left)}`);
    drive.shown.left = left;
  }
  setText('hud-ex-time', exerciseLeft === null ? '' : `bài còn ${mmss(exerciseLeft)}`);
  const exempt = rule.general.find((f) => f.limit?.kmh)?.exempt ?? [];
  const fast = run.kmh > rule.speedLimit && !exempt.includes(no);
  setText('hud-speed', `${fast ? '⚠ ' : ''}${Math.round(run.kmh)}`);
  $('hud-speed-cell').classList.toggle('low', fast);
  setText('hud-gear', run.gear);
  setText('pf-gear', run.gear);
  setText('ck-gear', run.gear);
  const turns = ctx.sim.turns(m, run.steer);
  setText('hud-turns', turns.text);
  setText('wf-turns', turns.text);
  setStyle('hud-wheel', 'transform', `rotate(${turns.deg}deg)`);
  document.querySelectorAll('.ck-wheel .rot').forEach((g) => g.setAttribute('transform', `rotate(${turns.deg.toFixed(1)})`));
  setStyle('hud-clutch', 'height', `${Math.round(run.clutch * 100)}%`);
  setText('hud-clutch-t', run.clutch > 0.75 ? 'Đạp hết' : run.clutch > 0.2 ? 'Nửa côn' : 'Nhả');
  setText('hud-rpm', String(run.rpm));
  setStyle('hud-rpm-bar', 'width', `${Math.min(100, (run.rpm / RPM_MAX) * 100)}%`);
  for (const [id, value] of [['clutch', run.clutch], ['brake', run.pedalBrake], ['gas', run.pedalGas]]) {
    const el = $(`pf-${id}`);
    if (!el) continue;
    el.classList.toggle('on', value > 0.05);
    el.firstChild.style.height = `${Math.round(value * 100)}%`;
  }
  $('pf-hb')?.classList.toggle('on', run.handbrake);
  $('ck-speed')?.setAttribute('transform', `rotate(${-120 + Math.min(240, (run.kmh / 120) * 240)})`);
  $('ck-rpm')?.setAttribute('transform', `rotate(${-120 + Math.min(240, (run.rpm / 7000) * 240)})`);
  const lamps = lampsHtml(run);
  if (drive.shown.lamps !== lamps) {
    $('hud-lamps').innerHTML = lamps;
    drive.shown.lamps = lamps;
  }
}

const gapWords = (metres) => (metres === null ? '—' : metres <= 0 ? 'đè vạch' : `${Math.round(metres * 100)} cm`);

function patchStage() {
  const { ctx, m, plan, state } = drive;
  const { run } = state;
  const [W, H] = m.course.size;
  setStyle('mm-car', 'left', `${(run.pose.x / W) * 100}%`);
  setStyle('mm-car', 'top', `${(run.pose.y / H) * 100}%`);
  if ($('gaps')) {
    const gaps = ctx.sim.gaps(m, run.pose);
    const stop = run.kmh > 0 ? ctx.sim.stopGap(m, run.pose) : null;
    setText('gaps', `Bánh trái tới vạch: ${gapWords(gaps.left)} · Bánh phải tới vạch: ${gapWords(gaps.right)}${stop === null ? '' : ` · Mũi xe tới vạch dừng: ${stop.toFixed(1).replace('.', ',')} m`}`);
  }
  const mark = plan.steps[run.step]?.mark ?? null;
  if (view) {
    view.draw({ pose: run.pose, steer: run.steer, cam, hazard: run.hazard, mark, light: ctx.sim.light(m, run.t), paths: cam === 'top' ? ctx.sim.wheelPaths(m, run.pose, run.steer, run.pose.dir < 0) : null, still: reducedMotion() });
    const label = `Sân 3D, góc nhìn ${camLabel(cam)}, xe đang ở bài ${driveClock(plan, drive.rule, state).no}`;
    if ($('stage-view').getAttribute('aria-label') !== label) $('stage-view').setAttribute('aria-label', label);
  } else draw2d(mark);
}

function draw2d(mark) {
  const svg = $('stage-view').querySelector('svg.course');
  if (!svg) return;
  const { pose } = drive.state.run;
  const [w, h] = VIEW_2D;
  svg.setAttribute('viewBox', `${(pose.x - w / 2).toFixed(2)} ${(pose.y - h / 2).toFixed(2)} ${w} ${h}`);
  $('car-2d').setAttribute('transform', `translate(${pose.x.toFixed(2)} ${pose.y.toFixed(2)}) rotate(${((pose.h * 180) / Math.PI).toFixed(1)})`);
  const dot = $('mark-2d');
  dot.style.display = mark ? '' : 'none';
  if (mark) dot.setAttribute('transform', `translate(${mark[0]} ${mark[1]})`);
}

function mount2d(host) {
  const { m, ctx } = drive;
  const { length, width } = m.course.car;
  host.removeAttribute('role');
  host.removeAttribute('aria-label');
  host.innerHTML = `${courseSvg(m.course, ctx.sim.roads(m), 'Sân sát hạch từ trên xuống, xe ở giữa')}<p class="no3d">Trình duyệt này không vẽ được 3D; đang dùng hình từ trên xuống.</p>`;
  const svg = host.querySelector('svg');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.insertAdjacentHTML('beforeend', `<g id="mark-2d"><circle r=".7" fill="none" stroke="#ffd21f" stroke-width=".25"/><circle r=".2" fill="#ffd21f"/></g><g id="car-2d"><rect x="${-length / 2}" y="${-width / 2}" width="${length}" height="${width}" rx=".45" fill="#c3c7cc" stroke="#111" stroke-width=".08"/><rect x=".2" y="${-width / 2 + 0.15}" width=".9" height="${width - 0.3}" rx=".2" fill="#2a2f38"/></g>`);
}

/** After a render: put the 3D canvas (or the 2D course) on the stage and run the frame loop. */
export function mountDrive() {
  const host = $('stage-view');
  if (!drive || !host) return;
  if (!uses3d()) mount2d(host);
  else if (!three) {
    load3d();
    host.innerHTML = '<p class="no3d" role="status">Đang dựng sân 3D…</p>';
  } else {
    const { m, ctx } = drive;
    try {
      view ??= three.createView({ course: m.course, roads: ctx.sim.roads(m, 0.5), height: (x, y) => ctx.sim.height(m, x, y), side: (x, y) => ctx.sim.side(m, x, y) });
    } catch (error) {
      fall2d();
      throw error;
    }
    if (!view) {
      fall2d();
      return;
    }
    view.canvas.addEventListener('webglcontextlost', fall2d, { once: true });
    host.setAttribute('role', 'img');
    host.replaceChildren(view.canvas);
  }
  drive.shown = { done: drive.state.run.done };
  patchAlerts();
  if (!drive.raf) drive.raf = requestAnimationFrame(frame);
  if (isTouch() && !drive.wake) keepAwake();
}

/** No WebGL 2 context for the renderer, or the context was lost: the 2D course from above for the rest of the page load. */
function fall2d() {
  threeFailed = true;
  dropView();
  if (drive) refresh();
}

/** Free the renderer and its WebGL context; losing the context on purpose is not a fault. */
function dropView() {
  view?.canvas.removeEventListener('webglcontextlost', fall2d);
  view?.dispose();
  view = null;
}

function keepAwake() {
  navigator.wakeLock?.request('screen').then((lock) => {
    if (drive) drive.wake = lock;
    else lock.release();
  }, (error) => {
    if (error.name !== 'NotAllowedError') throw error;
  });
}

function frame(now) {
  if (!drive) return;
  drive.raf = requestAnimationFrame(frame);
  const dt = tickSeconds(now - (drive.last || now));
  drive.last = now;
  const still = drive.paused || $('dlg').open || drive.state.run.done;
  if (!still) tick(dt);
  if ($('stage-view') && !(still && drive.shown.drawn)) {
    patchHud();
    patchStage();
    drive.shown.drawn = true;
  }
}

function tick(dt) {
  const before = drive.state;
  const { state, cues } = playDrive(drive.plan, before, dt, { voiceBusy: sound.busy(), lines: drive.lines });
  drive.state = state;
  for (const cue of cues) {
    if (cue.live) announce(cue.live);
    if (cue.say) say(cue.say);
    if (cue.play) sound.play(cue.play);
  }
  if (!$('stage-view')) return;
  if (state.step !== before.step || state.heard !== before.heard || state.guide !== before.guide || state.run.done !== before.run.done) patchPanel(state.step !== before.step);
  if (state.toast !== before.toast || state.run.hazard !== before.run.hazard) patchAlerts();
}

function refresh() {
  $('main').innerHTML = driveBody();
  mountDrive();
}

function pause() {
  if (!drive || drive.paused || drive.state.run.done || $('dlg').open) return;
  drive.paused = true;
  sound.stop();
  const dlg = $('dlg');
  dlg.className = '';
  dlg.innerHTML = `<h2 id="dlg-title">Tạm dừng</h2><p>Xe tự thi đang dừng.</p><div class="row" style="justify-content:flex-end"><a class="btn" id="dlg-drive-exit" href="#/m/${drive.m.id}/sim">Về sa hình</a><button class="primary" id="dlg-resume">Xem tiếp</button></div>`;
  dlg.showModal();
  $('dlg-resume').focus();
}

function setCam(next) {
  cam = next;
  refresh();
  announce(`Góc nhìn ${camLabel(cam)}`);
}

function toggleSound() {
  sound.mute(!sound.muted());
  const button = $('drive-sound');
  button.setAttribute('aria-pressed', String(!sound.muted()));
  button.innerHTML = sound.muted() ? ICON.mute : ICON.sound;
  announce(sound.muted() ? 'Tắt âm thanh máy chấm' : 'Bật âm thanh máy chấm');
}

/** Clicks on this page; true when handled. */
export function driveClick(t) {
  if (!drive) return false;
  if (t.dataset.cam) {
    setCam(t.dataset.cam);
    document.querySelector(`[data-cam="${cam}"]`).focus();
  } else if (t.id === 'drive-pause') pause();
  else if (t.id === 'drive-sound') toggleSound();
  else if (t.id === 'demo-speed') {
    drive.state = { ...drive.state, speed: drive.state.speed === 1 ? 2 : 1 };
    t.setAttribute('aria-pressed', String(drive.state.speed === 2));
    t.textContent = `Tốc độ ×${drive.state.speed}`;
    announce(`Tốc độ ×${drive.state.speed}`);
  } else if (t.id === 'demo-again') {
    drive = { ...newDrive(drive.ctx, drive.m), raf: drive.raf, wake: drive.wake };
    sound.stop();
    say('welcome');
    refresh();
    $('demo-speed').focus();
  } else if (t.id === 'dlg-resume') $('dlg').close();
  else if (t.id === 'dlg-drive-exit') $('dlg').close();
  else return false;
  return true;
}

/** `C` changes the view, `M` the sound, Escape pauses. */
export function driveKey(event) {
  if (!drive) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === 'c' && uses3d()) setCam(CAMS[(CAMS.findIndex(([k]) => k === cam) + 1) % CAMS.length][0]);
  else if (key === 'm') toggleSound();
  else if (key === 'Escape') pause();
  else return;
  event.preventDefault();
}

/** Leaving the page: stop the loop and the sound, free the WebGL context, let the screen sleep. */
export function leaveDrive() {
  if (!drive) return;
  cancelAnimationFrame(drive.raf);
  drive.wake?.release();
  drive = null;
  sound.stop();
  dropView();
}

document.addEventListener('visibilitychange', () => {
  if (!drive) return;
  if (document.hidden) pause();
  else if (isTouch()) keepAwake();
});
window.addEventListener('blur', pause);
for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => drive && sound.unlock());
$('dlg').addEventListener('close', () => {
  if (!drive?.paused) return;
  drive.paused = false;
  drive.last = 0;
  if (drive.state.sirenLeft > 0) sound.play('siren', drive.state.sirenLeft);
});
