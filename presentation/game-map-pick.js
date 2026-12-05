import { NIGHT_AFTER, isOpen, mapsOf } from '../business/game-maps.js';
import { drawScene } from './game-maps-art.js';
import { ICON, esc, fmtNumber } from './format.js';

/** Chọn bản đồ: a card per map with a live mini preview of its road; Cao tốc đêm stays locked until NIGHT_AFTER other maps are cleared. */

const PREVIEW_W = 120;
const PREVIEW_H = 80;
const PREVIEW_SPEED = 18;


function stateLine(map, entry, open, record) {
  if (!open) {
    const left = NIGHT_AFTER - Object.entries(record).filter(([id, e]) => id !== map.id && e.cleared).length;
    return `${ICON.lock}<span>Về đích ${NIGHT_AFTER} bản đồ khác để mở <span class="nowrap">(còn ${left})</span></span>`;
  }
  if (entry?.cleared) return `<span>✓ Đã về đích · Kỷ lục ${fmtNumber(entry.best)}</span>`;
  if (entry) return `<span>Kỷ lục ${fmtNumber(entry.best)} · đúng ${map.target} câu một lượt để về đích</span>`;
  return `<span>Đúng ${map.target} câu một lượt để về đích</span>`;
}

function card(moduleId, map, record, current) {
  const open = isOpen(map, record);
  const entry = record[map.id];
  const body = `<canvas class="game-map-art" data-map="${map.id}" width="${PREVIEW_W}" height="${PREVIEW_H}" aria-hidden="true"></canvas>
      <span class="game-map-name">${esc(map.name)}</span>
      <span class="game-map-topic">${esc(map.topic)} · ${map.count} câu</span>
      <span class="game-map-state">${stateLine(map, entry, open, record)}</span>`;
  const cls = `game-map${entry?.cleared ? ' is-cleared' : ''}`;
  return open
    ? `<li><a class="${cls}" href="#/m/${esc(moduleId)}/game/${map.id}"${map.id === current ? ' aria-current="page"' : ''}>${body}</a></li>`
    : `<li><div class="${cls} is-locked" aria-disabled="true">${body}</div></li>`;
}

/** The map picker of `module`; `record` is `lms:<id>:game` › `maps` (read with `readMaps`), `current` the map on screen, if any. */
export function mapPickHtml(module, record, current = null) {
  return `<section class="game-maps" aria-labelledby="game-maps-title">
    <h2 id="game-maps-title">Chọn bản đồ</h2>
    <p class="muted">Mỗi bản đồ là một chương; Phố cổ gồm câu của mọi chương.</p>
    <ul class="game-map-list">${mapsOf(module).map((map) => card(module.id, map, record, current)).join('')}</ul>
  </section>`;
}

/** `#/m/<id>/game/<map>` for a map the module lacks or has locked: Chọn bản đồ instead of that map's start screen. */
export function mapMissingHtml(module, record) {
  return `<p class="back-row"><a href="#/m/${esc(module.id)}/play">${ICON.back}Về trò chơi</a></p>
    <h1>Chạy Bằng Lái</h1>
    <p>Bản đồ này không có ở ${esc(module.short.replace(/^Hạng/, 'hạng'))} hoặc chưa mở. Chọn một bản đồ dưới đây.</p>
    ${mapPickHtml(module, record)}`;
}

/** Animate every preview canvas inside `root` (one frame only under reduced motion); stops by itself once `root` leaves the page. */
export function startMapPreviews(root, { dark, reduced }) {
  const canvases = [...root.querySelectorAll('canvas.game-map-art')].map((canvas) => {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { ctx, id: canvas.dataset.map, offset: (canvas.dataset.map.length * 37) % 200 };
  });
  const frame = (ms) => {
    const t = ms / 1000;
    for (const { ctx, id, offset } of canvases) drawScene(ctx, id, offset + t * PREVIEW_SPEED, PREVIEW_W, PREVIEW_H, t, { lanes: 3, laneW: 8, dark });
  };
  if (reduced) {
    frame(0);
    return;
  }
  const loop = (ms) => {
    if (!root.isConnected) return;
    frame(ms);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
