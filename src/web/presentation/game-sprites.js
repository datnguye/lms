import { DEFAULTS } from '../business/game-unlocks.js';

/**
 * The goat of the logo on its bike as pixel art, drawn in code: a side portrait (`side`, facing right) and a view from above (`top`, riding up the page, trail behind).
 * A sprite is a grid of colours (null is see-through); each part gets a dark 1-pixel outline, then the grid is painted one canvas pixel per cell and scaled up by CSS.
 */

export const SIZE = { side: { w: 36, h: 38 }, top: { w: 20, h: 44 } };
const HEADROOM = { side: 10, top: 0 };

const INK = '#1e1715';
const C = { fur: '#f4efe6', shade: '#cdbfab', horn: '#b08d5b', nose: '#e59a8c', hoof: '#5a4a3c', visor: '#8ecae6', tyre: '#2b2724', rim: '#8d969e', seat: '#3b2a22', light: '#ffe28a', metal: '#b8c0c8', dark: '#2b2724' };

const BIKES = {
  'xe-so': { body: '#c0392b', trim: '#8e2a20', r: 4 },
  'xe-ga': { body: '#2f7fd6', trim: '#e9eef2', r: 3 },
  'xe-dien': { body: '#2e9e57', trim: '#a7e3b9', r: 3 },
  'xe-co': { body: '#e9d8a6', trim: '#b8c0c8', r: 4 },
  'xe-cao': { body: '#e67e22', trim: '#f4efe6', r: 5 },
  'mo-to': { body: '#33414f', trim: '#d63a2f', r: 5 },
};

const OUTFITS = {
  'mu-do': { helmet: '#d63a2f' },
  'mu-vang': { helmet: '#f2c230' },
  'mu-xanh': { helmet: '#2f7fd6' },
  'ao-mua': { helmet: '#f2c230', coat: '#3fa34d' },
  'kinh-ram': { helmet: '#d63a2f', shades: true },
  khan: { helmet: '#2f7fd6', scarf: '#d63a2f' },
  'mu-ca-ham': { helmet: '#2b2724', full: true },
};

const TRAILS = { khong: () => {}, 'vet-khoi': smoke, 'vet-sao': stars, 'cau-vong': rainbow };

const grid = (w, h, top = 0) => ({ w, h, top, px: Array(w * h).fill(null) });

function set(g, x, y, c) {
  const row = y + g.top;
  if (x >= 0 && row >= 0 && x < g.w && row < g.h) g.px[row * g.w + x] = c;
}

function rect(g, x, y, w, h, c) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(g, x + i, y + j, c);
}

function disc(g, cx, cy, r, c) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) set(g, x, y, c);
}

function line(g, x0, y0, x1, y1, c, t = 1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s++) rect(g, Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps), t, t, c);
}

/** Draw one part on its own grid, ring it with ink, then lay it over `g`. */
function part(g, draw) {
  const layer = grid(g.w, g.h, g.top);
  draw(layer);
  const filled = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && layer.px[y * g.w + x];
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const c = layer.px[y * g.w + x] ?? (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1) ? INK : null);
      if (c) g.px[y * g.w + x] = c;
    }
  }
}

function sideWheel(g, cx, cy, r, knobby) {
  part(g, (l) => {
    disc(l, cx, cy, r, C.tyre);
    disc(l, cx, cy, r - 1.6, C.rim);
    disc(l, cx, cy, r - 2.6, C.tyre);
    set(l, cx, cy, C.metal);
    if (knobby) for (let a = 0; a < 8; a++) set(l, Math.round(cx + (r + 1) * Math.cos(a * 0.785)), Math.round(cy + (r + 1) * Math.sin(a * 0.785)), C.tyre);
  });
}

const SIDE_BODY = {
  'xe-so': (l, b) => { rect(l, 4, 14, 10, 3, b.body); rect(l, 13, 19, 6, 3, C.metal); line(l, 15, 18, 22, 12, b.body, 2); rect(l, 21, 11, 3, 8, b.body); rect(l, 3, 21, 8, 1, C.metal); },
  'xe-ga': (l, b) => { rect(l, 3, 13, 12, 6, b.body); rect(l, 4, 18, 10, 2, b.trim); rect(l, 14, 19, 8, 2, b.body); rect(l, 21, 10, 4, 10, b.body); rect(l, 22, 11, 2, 7, b.trim); },
  'xe-dien': (l, b) => { rect(l, 5, 14, 9, 2, b.body); rect(l, 11, 16, 7, 4, b.trim); rect(l, 12, 17, 5, 2, b.body); line(l, 17, 19, 23, 11, b.body, 2); rect(l, 22, 10, 2, 4, b.body); },
  'xe-co': (l, b) => { rect(l, 4, 14, 10, 3, b.body); rect(l, 13, 18, 6, 4, C.metal); line(l, 15, 17, 22, 12, b.trim, 2); rect(l, 20, 11, 4, 8, b.body); rect(l, 3, 20, 9, 2, C.metal); rect(l, 26, 15, 5, 3, b.trim); },
  'xe-cao': (l, b) => { rect(l, 2, 12, 12, 2, b.body); rect(l, 12, 16, 6, 4, C.metal); line(l, 12, 15, 22, 11, b.body, 2); rect(l, 25, 12, 6, 2, b.body); rect(l, 4, 15, 6, 1, C.metal); },
  'mo-to': (l, b) => { rect(l, 3, 13, 9, 3, b.body); rect(l, 4, 15, 6, 1, b.trim); rect(l, 11, 17, 9, 5, C.metal); rect(l, 13, 10, 9, 5, b.body); rect(l, 14, 11, 6, 1, b.trim); rect(l, 21, 8, 5, 9, b.body); rect(l, 2, 20, 10, 2, C.metal); },
};

const SIDE_SEAT = { 'xe-so': [10, 13], 'xe-ga': [9, 12], 'xe-dien': [10, 13], 'xe-co': [10, 13], 'xe-cao': [9, 11], 'mo-to': [9, 12] };

function sideBike(g, id) {
  const b = BIKES[id];
  const ground = SIZE.side.h - HEADROOM.side - 1;
  const [rear, front] = [[7, ground - b.r], [27, ground - b.r]];
  sideWheel(g, ...rear, b.r, id === 'xe-cao');
  sideWheel(g, ...front, b.r, id === 'xe-cao');
  part(g, (l) => {
    SIDE_BODY[id](l, b);
    line(l, 24, 8, front[0], front[1], C.metal, 1);
    const [sx, sy] = SIDE_SEAT[id];
    rect(l, sx - 5, sy, 10, 2, C.seat);
  });
}

function sideGoat(g, id, o) {
  const [sx, sy] = SIDE_SEAT[id];
  const body = o.coat ?? C.fur;
  part(g, (l) => {
    if (o.coat) rect(l, sx - 4, sy - 3, 3, 4, o.coat);
    rect(l, sx - 2, sy - 8, 6, 8, body);
    rect(l, sx + 1, sy - 2, 7, 3, body);
    rect(l, sx + 6, sy, 2, 5, C.fur);
    rect(l, sx + 6, sy + 5, 3, 1, C.hoof);
  });
  part(g, (l) => {
    rect(l, sx - 3, sy - 13, 3, 2, C.fur);
    rect(l, sx - 1, sy - 15, 7, 6, C.fur);
    rect(l, sx + 5, sy - 13, 4, 3, C.fur);
    set(l, sx + 8, sy - 12, C.nose);
    set(l, sx + 4, sy - 13, INK);
    rect(l, sx + 5, sy - 10, 2, 2, C.shade);
    if (o.shades) { rect(l, sx + 3, sy - 13, 4, 1, C.dark); rect(l, sx, sy - 13, 3, 1, C.dark); }
    if (o.scarf) { rect(l, sx - 2, sy - 9, 7, 2, o.scarf); rect(l, sx - 6, sy - 9, 4, 1, o.scarf); rect(l, sx - 7, sy - 8, 2, 1, o.scarf); }
  });
  part(g, (l) => {
    if (o.full) { rect(l, sx - 2, sy - 17, 9, 8, o.helmet); rect(l, sx - 1, sy - 18, 7, 1, o.helmet); rect(l, sx + 3, sy - 14, 5, 2, C.visor); }
    else { rect(l, sx - 2, sy - 17, 8, 3, o.helmet); rect(l, sx - 1, sy - 18, 6, 1, o.helmet); rect(l, sx + 5, sy - 15, 2, 1, o.helmet); }
  });
  part(g, (l) => { line(l, sx - 1, sy - 18, sx - 4, sy - 21, C.horn, 1); line(l, sx + 2, sy - 18, sx, sy - 22, C.horn, 1); });
}

function sideFront(g, id, o) {
  const [sx, sy] = SIDE_SEAT[id];
  part(g, (l) => {
    rect(l, 22, 7, 4, 1, C.metal);
    rect(l, 26, 8, 2, 2, C.light);
    line(l, sx + 2, sy - 7, 23, 8, o.coat ?? C.fur, 2);
  });
}

function topBike(g, id) {
  const b = BIKES[id];
  const knobby = id === 'xe-cao';
  part(g, (l) => {
    rect(l, 9, 1, 2, 2 + b.r, C.tyre);
    rect(l, 9, 30 - b.r - 2, 2, b.r + 2, C.tyre);
    if (knobby) for (let y = 1; y < 30; y += 2) if (y < 3 + b.r || y > 27 - b.r) { set(l, 8, y, C.tyre); set(l, 11, y, C.tyre); }
  });
  const wide = { 'xe-ga': 8, 'mo-to': 8, 'xe-cao': 4 }[id] ?? 6;
  part(g, (l) => {
    rect(l, 10 - wide / 2, 8, wide, 18, b.body);
    rect(l, 9, 10, 2, 14, b.trim);
    rect(l, 8, 5, 4, 2, C.light);
    rect(l, 8, 17, 4, 7, C.seat);
  });
}

function topGoat(g, o) {
  const body = o.coat ?? C.fur;
  part(g, (l) => {
    if (o.coat) rect(l, 5, 16, 10, 6, o.coat);
    rect(l, 5, 13, 10, 5, body);
    rect(l, 4, 9, 2, 5, body);
    rect(l, 14, 9, 2, 5, body);
    if (o.scarf) { rect(l, 6, 13, 8, 2, o.scarf); rect(l, 11, 15, 2, 6, o.scarf); }
  });
  part(g, (l) => {
    rect(l, 1, 8, 18, 2, C.metal);
    rect(l, 1, 8, 2, 2, C.dark);
    rect(l, 17, 8, 2, 2, C.dark);
  });
  part(g, (l) => {
    if (!o.full) { rect(l, 9, 9, 2, 3, C.fur); set(l, 9, 9, C.nose); set(l, 10, 9, C.nose); }
    rect(l, 5, 14, 2, 1, C.fur);
    rect(l, 13, 14, 2, 1, C.fur);
    disc(l, 9.5, 14, o.full ? 4 : 3.4, o.helmet);
    if (o.full) rect(l, 8, 10, 4, 1, C.visor);
    if (o.shades) rect(l, 7, 11, 6, 1, C.dark);
  });
  part(g, (l) => { line(l, 7, 16, 6, 19, C.horn); line(l, 12, 16, 13, 19, C.horn); });
}

function smoke(g) {
  [[10, 32, 2], [8, 36, 2.5], [12, 39, 2.5], [9, 42, 2]].forEach(([x, y, r]) => disc(g, x, y, r, '#b9b2a8'));
}

function stars(g) {
  [[9, 32], [13, 35], [6, 37], [11, 40], [15, 42], [4, 42]].forEach(([x, y]) => { rect(g, x - 1, y, 3, 1, '#f2c230'); rect(g, x, y - 1, 1, 3, '#f2c230'); });
}

function rainbow(g) {
  ['#d63a2f', '#e67e22', '#f2c230', '#2e9e57', '#2f7fd6', '#7d4fc4'].forEach((c, i) => rect(g, 7 + i, 30, 1, 14, c));
}

/** The colour grid of the goat riding `look` (`{ bike, outfit, trail }`; unknown ids fall back to the defaults) in `view` (`side` or `top`). */
export function riderGrid(view, look) {
  const bike = BIKES[look.bike] ? look.bike : DEFAULTS.bike;
  const outfit = OUTFITS[look.outfit] ?? OUTFITS[DEFAULTS.outfit];
  const g = grid(SIZE[view].w, SIZE[view].h, HEADROOM[view]);
  if (view === 'side') {
    sideBike(g, bike);
    sideGoat(g, bike, outfit);
    sideFront(g, bike, outfit);
  } else {
    (TRAILS[look.trail] ?? TRAILS[DEFAULTS.trail])(g);
    topBike(g, bike);
    topGoat(g, outfit);
  }
  return g;
}

/** Paint grid `g` on a 2D context at (`x`, `y`), `scale` canvas pixels a cell; for the runner, which draws on its own canvas. */
export function drawGrid(context, g, x = 0, y = 0, scale = 1) {
  g.px.forEach((c, i) => {
    if (!c) return;
    context.fillStyle = c;
    context.fillRect(x + (i % g.w) * scale, y + Math.floor(i / g.w) * scale, scale, scale);
  });
}

/** The canvas of a sprite for the page's HTML; `paintSprites` draws it after render. */
export function spriteHtml(view, look, className = '') {
  const { w, h } = SIZE[view];
  return `<canvas class="sprite sprite-${view} ${className}" width="${w}" height="${h}" data-sprite="${view}" data-bike="${look.bike}" data-outfit="${look.outfit}" data-trail="${look.trail ?? ''}" aria-hidden="true"></canvas>`;
}

/** Draw every sprite canvas under `root`. */
export function paintSprites(root) {
  root.querySelectorAll('canvas[data-sprite]').forEach((canvas) => {
    const context = canvas.getContext('2d');
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid(context, riderGrid(canvas.dataset.sprite, canvas.dataset));
  });
}
