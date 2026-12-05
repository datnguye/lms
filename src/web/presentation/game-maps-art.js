import { mulberry32 } from '../business/random.js';

/** Bản đồ art for Chạy Bằng Lái: per-map pixel tilesets for a top-down road scrolling forward. Every size is in low-resolution canvas pixels (the page scales the canvas up whole, without smoothing). Decoration is picked by a hash of the row, so it never flickers; each tile is drawn once into an offscreen canvas and reused. */

const TILE_W = 48;
const TILE_H = 32;
const VARIANTS = 8;
const DASH = 12;
const SHADOW = 'rgba(0,0,0,0.28)';
const NIGHT = [20, 26, 43];
const NIGHT_MIX = 0.52;

const tiles = new Map();
const nights = new Map();

/** A stable non-negative integer for a few integers. */
function hash(...parts) {
  let h = 2166136261;
  for (const part of parts) h = Math.imul(h ^ (part | 0), 16777619) ^ (h >>> 13);
  return (h ^ (h >>> 16)) >>> 0;
}

const R = (g, color, x, y, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];
const int = (rnd, low, high) => low + Math.floor(rnd() * (high - low + 1));

function disc(g, color, cx, cy, r) {
  g.fillStyle = color;
  for (let dy = -r; dy <= r; dy += 1) {
    const half = Math.round(Math.sqrt(r * r - dy * dy));
    g.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
  }
}

const glows = new Map();
/** A soft pool of light in four pixel steps, centred on (cx, cy). */
function glow(ctx, color, cx, cy, r) {
  if (color.endsWith(',0)')) return;
  const key = `${color}|${r}`;
  if (!glows.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = r * 2 + 1;
    canvas.height = r * 2 + 1;
    const g = canvas.getContext('2d');
    for (const share of [1, 0.75, 0.5, 0.28]) disc(g, color, r, r, Math.max(1, Math.round(r * share)));
    glows.set(key, canvas);
  }
  ctx.drawImage(glows.get(key), cx - r, cy - r);
}

function toNight(hex) {
  if (!nights.has(hex)) {
    const value = parseInt(hex.slice(1), 16);
    const rgb = [value >> 16, (value >> 8) & 255, value & 255];
    const grey = (rgb[0] + rgb[1] + rgb[2]) / 3;
    const mixed = rgb.map((c, i) => Math.round((c * 0.8 + grey * 0.2) * (1 - NIGHT_MIX) + NIGHT[i] * NIGHT_MIX));
    nights.set(hex, `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`);
  }
  return nights.get(hex);
}

const nightOf = (value) => (Array.isArray(value) ? value.map(nightOf) : typeof value === 'string' && value.startsWith('#') ? toNight(value) : value);

function tree(g, p, rnd, cx, cy, r) {
  disc(g, SHADOW, cx + 2, cy + 2, r);
  disc(g, p.treeDark, cx, cy, r);
  disc(g, p.tree, cx - 1, cy - 1, r - 1);
  if (r > 3) disc(g, p.treeLight, cx - 2, cy - 2, r - 3);
  for (let i = 0; i < r * 2; i += 1) R(g, rnd() < 0.5 ? p.treeDark : p.treeLight, cx + int(rnd, -r + 1, r - 1), cy + int(rnd, -r + 1, r - 1));
}

function pine(g, p, rnd, cx, cy, r) {
  disc(g, SHADOW, cx + 2, cy + 2, r + 1);
  disc(g, p.pineDark, cx, cy, r);
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]]) R(g, p.pineDark, cx + dx * (r + 1), cy + dy * (r + 1));
  disc(g, p.pine, cx - 1, cy - 1, r - 1);
  if (r > 2) disc(g, p.pineLight, cx - 1, cy - 2, r - 3);
  R(g, p.pineLight, cx - 1, cy - 1);
  if (rnd() < 0.5) R(g, p.pineLight, cx + 1, cy - r + 1);
}

/** A parked motorbike seen from above, nose toward the road (to the right in a left-side tile). */
function bike(g, x, y, color) {
  R(g, '#1d1d22', x, y + 1, 8, 1);
  R(g, color, x + 1, y, 5, 3);
  R(g, '#2a2a30', x + 2, y + 1, 3, 1);
  R(g, '#3a3a40', x + 6, y, 1, 3);
  R(g, '#fff1b8', x + 7, y + 1);
}

/** A car seen from above, nose toward the road, `w` × 9. */
function car(g, x, y, w, color, glass) {
  R(g, SHADOW, x + 1, y + 1, w, 9);
  R(g, '#1b1b20', x + 2, y - 1, 3, 11);
  R(g, '#1b1b20', x + w - 5, y - 1, 3, 11);
  R(g, color, x, y, w, 9);
  R(g, glass, x + 3, y + 1, 2, 7);
  R(g, glass, x + w - 6, y + 1, 3, 7);
  R(g, 'rgba(255,255,255,0.22)', x + 1, y + 1, w - 2, 1);
  R(g, '#fff1b8', x + w - 1, y + 1, 1, 2);
  R(g, '#fff1b8', x + w - 1, y + 6, 1, 2);
}

function roof(g, x, y, w, h, [light, base, dark], ridge) {
  const mid = x + Math.floor(w / 2);
  R(g, light, x, y, mid - x, h);
  R(g, base, mid, y, x + w - mid, h);
  for (let i = y + 1; i < y + h; i += 2) {
    R(g, base, x, i, mid - x, 1);
    R(g, dark, mid, i, x + w - mid, 1);
  }
  R(g, ridge, mid, y, 1, h);
  R(g, dark, x, y + h - 1, w, 1);
  R(g, 'rgba(255,255,255,0.18)', x, y, w, 1);
}

function flatRoof(g, p, rnd, x, y, w, h) {
  const tone = pick(rnd, p.concrete);
  R(g, p.parapet, x, y, w, h);
  R(g, tone, x + 1, y + 1, w - 2, h - 2);
  R(g, SHADOW, x + 1, y + 1, w - 2, 1);
  R(g, SHADOW, x + 1, y + 1, 1, h - 2);
  const items = int(rnd, 1, 3);
  for (let i = 0; i < items; i += 1) {
    const kind = rnd();
    const ix = x + int(rnd, 3, w - 7);
    const iy = y + int(rnd, 3, h - 6);
    if (kind < 0.4) { R(g, SHADOW, ix + 1, iy + 1, 4, 3); R(g, p.ac, ix, iy, 4, 3); R(g, p.acDark, ix + 1, iy + 1, 2, 1); }
    else if (kind < 0.75) { disc(g, SHADOW, ix + 3, iy + 3, 2); disc(g, pick(rnd, p.tank), ix + 2, iy + 2, 2); R(g, 'rgba(255,255,255,0.5)', ix + 1, iy + 1); }
    else { R(g, p.solarFrame, ix, iy, 5, 4); R(g, p.solar, ix, iy, 2, 1); R(g, p.solar, ix + 3, iy, 2, 1); R(g, p.solar, ix, iy + 2, 2, 1); R(g, p.solar, ix + 3, iy + 2, 2, 1); }
  }
}

function bricks(g, color, line, x, y, w, h, size = 4) {
  R(g, color, x, y, w, h);
  for (let j = y; j < y + h; j += size) {
    R(g, line, x, j, w, 1);
    for (let i = x + ((j / size) % 2 ? 0 : size / 2); i < x + w; i += size) R(g, line, i, j, 1, size);
  }
}

function sidewalkLeft(g, p, from, width) {
  bricks(g, p.walk, p.walkLine, from, 0, width, TILE_H);
  R(g, p.curb, TILE_W - 2, 0, 2, TILE_H);
  R(g, p.curbDark, TILE_W - 1, 0, 1, TILE_H);
}

const PHO_CO = {
  palette: {
    road: '#646875', speck: '#6d7180', lane: '#f2eee2', edge: '#e6dfcc',
    ground: '#cdb48e', walk: '#d7b48c', walkLine: '#c09a72', curb: '#ece3cd', curbDark: '#bdb29a', wall: '#e9c26c', wallDark: '#c79c48',
    roofs: [['#d27a55', '#b4513a', '#8f3a28'], ['#c86b4a', '#a84834', '#7f3022'], ['#b98a6d', '#9a6a52', '#74503d'], ['#dc9a58', '#c0743a', '#93562a']],
    ridge: '#6b2a1d', terrace: '#d9cdb5', pot: '#4f8a3c',
    tree: '#4f8a3c', treeDark: '#376b2d', treeLight: '#73ad55',
    awnings: [['#2f7f6f', '#e8e0cc'], ['#c23b3b', '#f1e6cf'], ['#2d5ea8', '#e8e0cc']],
    bikes: ['#c0392b', '#2c6fbb', '#e5e5e5', '#2b2b2b', '#d98c1f', '#7a3fa0'],
    stools: ['#d23c3c', '#2e7fd1', '#e7c33b'], table: '#9a9a9a', basket: '#c79a4b', fruit: ['#e8572e', '#f2c94c', '#7cbf3f'],
    lanterns: ['#e0402c', '#f2b13c'], string: '#3a2a22', glow: 'rgba(255,190,90,0)', spill: 'rgba(255,200,110,0)',
  },
  dark: { road: '#2b2e38', speck: '#32363f', lane: '#cfcab8', edge: '#a9a291', glow: 'rgba(255,170,70,0.16)', spill: 'rgba(255,190,100,0.16)', lanterns: ['#ff5a3c', '#ffc54d'] },
  near(g, p, rnd) {
    R(g, p.ground, 0, 0, TILE_W, TILE_H);
    sidewalkLeft(g, p, 32, 16);
    let y = 0;
    while (y < TILE_H) {
      const h = Math.min(TILE_H - y, pick(rnd, [8, 10, 12, 16]));
      roof(g, 0, y, 29, h, pick(rnd, p.roofs), p.ridge);
      if (rnd() < 0.3) { R(g, p.terrace, 1, y + 1, 9, h - 2); R(g, p.pot, 2, y + 2, 2, 2); R(g, p.pot, 6, y + h - 4, 2, 2); }
      R(g, p.wall, 29, y, 3, h);
      R(g, p.wallDark, 29, y + h - 1, 3, 1);
      const [a, b] = pick(rnd, p.awnings);
      for (let i = y + 1; i < y + h - 1; i += 1) R(g, i % 2 ? a : b, 32, i, 3, 1);
      R(g, SHADOW, 35, y + 1, 1, h - 2);
      R(g, p.spill, 35, y + 1, 9, h - 2);
      y += h;
    }
    const item = rnd();
    if (item < 0.4) {
      for (let by = int(rnd, 1, 4); by < TILE_H - 3; by += 4) if (rnd() < 0.8) bike(g, 37, by, pick(rnd, p.bikes));
    } else if (item < 0.6) {
      const ty = int(rnd, 6, 20);
      R(g, SHADOW, 40, ty + 1, 4, 4); R(g, p.table, 39, ty, 4, 4);
      for (const [dx, dy] of [[-3, 0], [5, 1], [1, -3], [1, 5]]) R(g, pick(rnd, p.stools), 39 + dx, ty + dy, 2, 2);
    } else if (item < 0.75) {
      const ty = int(rnd, 4, 20);
      for (const dy of [0, 7]) { disc(g, SHADOW, 42, ty + dy + 1, 2); disc(g, p.basket, 41, ty + dy, 2); for (let i = 0; i < 3; i += 1) R(g, pick(rnd, p.fruit), 40 + int(rnd, 0, 2), ty + dy - 1 + int(rnd, 0, 2)); }
      R(g, '#6b4a2b', 41, ty + 2, 1, 4);
    } else tree(g, p, rnd, 39, int(rnd, 8, 22), 6);
  },
  far(g, p, rnd) {
    R(g, p.ground, 0, 0, TILE_W, TILE_H);
    for (const x of [0, 24]) {
      let y = 0;
      while (y < TILE_H) {
        const h = Math.min(TILE_H - y, pick(rnd, [8, 12, 16]));
        if (rnd() < 0.15) { R(g, p.terrace, x, y, 24, h); R(g, p.pot, x + 3, y + 2, 2, 2); R(g, '#7fa9c9', x + 12, y + 2, 4, 3); }
        else roof(g, x, y, 24, h, pick(rnd, p.roofs), p.ridge);
        y += h;
      }
    }
    if (rnd() < 0.5) tree(g, p, rnd, int(rnd, 8, 40), int(rnd, 6, 26), int(rnd, 5, 7));
  },
  live(ctx, at, y, row, t, p, special, side) {
    if (hash(row, 7 + side) % 3) return;
    const sy = y + 9;
    R(ctx, p.string, at(2, 13), sy, 13, 1);
    p.lanterns.forEach((color, i) => {
      [3, 7, 11].forEach((o, k) => {
        if ((k + i) % 2) return;
        const sway = Math.round(Math.sin(t * 2.4 + row + k) * 0.7);
        const x = at(o, 2);
        glow(ctx, p.glow, x + 1, sy + 2 + sway, 4);
        R(ctx, color, x, sy + 1 + sway, 2, 3);
        R(ctx, '#f6d36b', x, sy + 1 + sway, 2, 1);
      });
    });
  },
};

const lights = (t, row) => {
  const phase = (t + (hash(row, 3) % 9)) % 9;
  return phase < 4 ? 2 : phase < 5 ? 1 : 0;
};

function lamp(ctx, halo, color, x, y, on) {
  if (on) glow(ctx, halo, x + 1, y + 1, 3);
  R(ctx, color, x, y, 2, 2);
}

const NGA_TU = {
  palette: {
    road: '#5d616c', speck: '#666a76', lane: '#f4f4ee', edge: '#f4f4ee', zebra: '#f4f4ee', stop: '#f4f4ee',
    walk: '#c4c7cb', walkLine: '#b0b4b9', curb: '#e8eaec', curbDark: '#a9adb3', ground: '#c4c7cb',
    parapet: '#9aa0a8', concrete: ['#b9bec4', '#aeb3ba', '#c3c6c2', '#a6abb0', '#c9b8a0', '#8fa7bd', '#9fbf8a'], ac: '#e6e9ec', acDark: '#7d848c', tank: ['#3f7fbf', '#c9ced3'], solar: '#3d5a8a', solarFrame: '#26364f',
    glass: '#5b8ea6', glassLight: '#8cc0d3', glassDark: '#3f6b80',
    tree: '#4a8b4a', treeDark: '#356b38', treeLight: '#6fb063', soil: '#7a5c3e',
    pole: '#30343b', red: '#ff4b3e', amber: '#ffbf3c', green: '#3fd97a', off: '#4a4f58', glow: 'rgba(255,255,255,0)',
  },
  dark: { road: '#2a2d36', speck: '#30343e', lane: '#cfcfc6', edge: '#cfcfc6', zebra: '#cfcfc6', stop: '#cfcfc6', red: '#ff4b3e', amber: '#ffbf3c', green: '#3fd97a', off: '#2c3038', glow: 'rgba(255,255,255,0.22)', glassLight: '#3a6f86', windows: '#ffd27a' },
  special: (row) => row % 6 === 0,
  near(g, p, rnd) {
    R(g, p.ground, 0, 0, TILE_W, TILE_H);
    sidewalkLeft(g, p, 34, 14);
    if (rnd() < 0.35) {
      R(g, p.glassDark, 0, 0, 31, TILE_H);
      R(g, p.glass, 1, 1, 29, TILE_H - 2);
      for (let i = -TILE_H; i < 31; i += 7) for (let k = 0; k < TILE_H - 2; k += 1) if (i + k >= 1 && i + k < 30) R(g, p.glassLight, i + k, 1 + k);
      R(g, SHADOW, 31, 1, 2, TILE_H - 1);
      if (p.windows) for (let k = 0; k < 6; k += 1) R(g, p.windows, int(rnd, 3, 27), int(rnd, 3, 28), 2, 1);
    } else {
      let y = 0;
      while (y < TILE_H) {
        const h = Math.min(TILE_H - y, pick(rnd, [14, 16, 18]));
        flatRoof(g, p, rnd, 0, y, 32, h);
        y += h;
      }
    }
    if (rnd() < 0.6) {
      const ty = int(rnd, 8, 22);
      R(g, p.soil, 39, ty - 2, 5, 5);
      tree(g, p, rnd, 41, ty, 5);
    }
  },
  far(g, p, rnd) {
    R(g, p.ground, 0, 0, TILE_W, TILE_H);
    for (const x of [0, 24]) {
      let y = 0;
      while (y < TILE_H) {
        const h = Math.min(TILE_H - y, pick(rnd, [10, 16, 22]));
        flatRoof(g, p, rnd, x, y, 24, h);
        y += h;
      }
    }
  },
  nearSpecial(g, p) {
    R(g, p.ground, 0, 0, TILE_W, TILE_H);
    R(g, p.road, 0, 6, TILE_W, 20);
    R(g, p.walk, 0, 0, TILE_W, 6);
    R(g, p.walk, 0, 26, TILE_W, 6);
    R(g, p.curb, 0, 5, TILE_W - 2, 1);
    R(g, p.curb, 0, 26, TILE_W - 2, 1);
    R(g, p.curb, TILE_W - 2, 0, 2, 6);
    R(g, p.curb, TILE_W - 2, 26, 2, 6);
    for (let x = 0; x < 28; x += 6) R(g, p.lane, x, 16, 3, 1);
    for (let y = 8; y < 25; y += 3) R(g, p.zebra, 33, y, 10, 2);
    R(g, p.stop, 31, 16, 1, 9);
  },
  farSpecial(g, p) {
    R(g, p.walk, 0, 0, TILE_W, 6);
    R(g, p.walk, 0, 26, TILE_W, 6);
    R(g, p.road, 0, 6, TILE_W, 20);
    R(g, p.curb, 0, 5, TILE_W, 1);
    R(g, p.curb, 0, 26, TILE_W, 1);
    for (let x = 1; x < TILE_W; x += 6) R(g, p.lane, x, 16, 3, 1);
  },
  live(ctx, at, y, row, t, p, special) {
    if (!special) return;
    const state = lights(t, row);
    const x = at(1, 4);
    R(ctx, SHADOW, x + 1, y + 21, 4, 11);
    R(ctx, p.pole, x, y + 20, 4, 11);
    [p.red, p.amber, p.green].forEach((color, i) => lamp(ctx, p.glow, i === state ? color : p.off, x + 1, y + 21 + i * 3, i === state));
  },
  roadDecor(ctx, road, y, row, t, p) {
    if (row % 6) return;
    R(ctx, p.road, road.left, y + 6, road.right - road.left, 20);
    for (let x = road.left + 2; x < road.right - 2; x += 4) {
      R(ctx, p.zebra, x, y + 27, 2, 5);
      R(ctx, p.zebra, x, y, 2, 5);
    }
  },
};

const LANG_QUE = {
  palette: {
    road: '#9c978b', speck: '#a7a296', lane: '#f3f0e6', edge: '#f3f0e6', joint: '#86827a',
    ground: '#c8a96b', dirt: '#c8a96b', pebble: '#a88b55', grass: '#7fae4a', bank: '#a5884f', bankLight: '#bda266',
    rice: ['#7fbf4a', '#6aa83d', '#94c95a', '#d8c158'], riceDark: '#5c9435', water: '#8fc7c9', waterLight: '#c5e6e3',
    bamboo: '#5f9e3a', bambooDark: '#3f7a2a', bambooLight: '#8cc65a',
    buffalo: '#5a5862', buffaloDark: '#38363d', buffaloLight: '#706d78', muzzle: '#8a8590', egret: '#ffffff', horn: '#e6dfcf', hay: '#e0bd57', hayDark: '#b8952f',
    roofs: [['#d27a55', '#b4513a', '#8f3a28']], ridge: '#6b2a1d', tree: '#4f8a3c', treeDark: '#376b2d', treeLight: '#73ad55',
    banana: '#79b84a',
  },
  dark: { road: '#3b3c41', speck: '#424349', lane: '#c9c6b8', edge: '#c9c6b8', waterLight: '#9fb7d6', fly: '#e9ff8a', flyGlow: 'rgba(220,255,120,0.25)', windows: '#ffd27a' },
  near(g, p, rnd) {
    paddy(g, p, rnd, 0, 0, 36, TILE_H);
    R(g, p.grass, 36, 0, 3, TILE_H);
    R(g, p.dirt, 39, 0, 9, TILE_H);
    for (let i = 0; i < 10; i += 1) R(g, p.pebble, int(rnd, 39, 46), int(rnd, 0, 31));
    for (let i = 0; i < 8; i += 1) R(g, p.riceDark, int(rnd, 36, 39), int(rnd, 0, 31));
    const item = rnd();
    if (item < 0.35) bambooClump(g, p, rnd, int(rnd, 28, 34), int(rnd, 8, 24));
    else if (item < 0.55) buffalo(g, p, rnd, int(rnd, 14, 26), int(rnd, 4, 18));
    else if (item < 0.7) { disc(g, SHADOW, 32, 18, 4); disc(g, p.hayDark, 30, 16, 4); disc(g, p.hay, 29, 15, 3); R(g, p.hayDark, 29, 15); }
  },
  far(g, p, rnd) {
    if (rnd() < 0.2) {
      R(g, p.grass, 0, 0, TILE_W, TILE_H);
      roof(g, 8, 6, 20, 14, pick(rnd, p.roofs), p.ridge);
      if (p.windows) R(g, p.windows, 29, 12, 1, 2);
      R(g, p.dirt, 28, 6, 8, 14);
      for (const [x, y] of [[38, 6], [6, 24], [40, 24]]) banana(g, p, x, y);
      return;
    }
    paddy(g, p, rnd, 0, 0, TILE_W, TILE_H);
    if (rnd() < 0.4) bambooClump(g, p, rnd, int(rnd, 6, 40), int(rnd, 6, 26));
  },
  overlay(ctx, w, h, t, s, road, p) {
    if (!p.fly) return;
    for (let i = 0; i < 14; i += 1) {
      const side = i % 2 ? road.right + ((hash(i, 1) % 60) + 4) : road.left - ((hash(i, 2) % 60) + 4);
      const y = (((hash(i, 3) % h) + s * 0.6 + Math.sin(t * 0.7 + i) * 6) % h + h) % h;
      if (Math.sin(t * 2 + i * 1.7) > 0.2) { R(ctx, p.flyGlow, Math.round(side) - 1, Math.round(y) - 1, 3, 3); R(ctx, p.fly, Math.round(side), Math.round(y)); }
    }
  },
  roadDecor(ctx, road, y, row, t, p) {
    R(ctx, p.joint, road.left + 2, y, road.right - road.left - 4, 1);
  },
};

function banana(g, p, x, y) {
  disc(g, SHADOW, x + 2, y + 2, 4);
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) for (let k = 1; k <= 4; k += 1) R(g, k > 2 ? p.banana : p.bambooDark, x + dx * k, y + dy * k, 1, 1);
  R(g, p.bambooLight, x, y);
}

function paddy(g, p, rnd, x, y, w, h) {
  R(g, p.bank, x, y, w, h);
  const plots = [];
  for (let py = y; py < y + h;) {
    const ph = Math.min(y + h - py, int(rnd, 10, 16));
    for (let px = x; px < x + w;) {
      const pw = Math.min(x + w - px, int(rnd, 12, 24));
      plots.push([px, py, pw, ph]);
      px += pw;
    }
    py += ph;
  }
  for (const [px, py, pw, ph] of plots) {
    const stage = pick(rnd, p.rice);
    R(g, p.water, px + 1, py + 1, pw - 1, ph - 1);
    const young = rnd() < 0.3;
    for (let i = py + 1; i < py + ph; i += young ? 2 : 1) R(g, stage, px + 1, i, pw - 1, 1);
    if (young) for (let i = 0; i < 2; i += 1) R(g, p.waterLight, px + int(rnd, 2, pw - 3), py + 2 + 2 * int(rnd, 0, (ph - 4) / 2) + 1, 2, 1);
    else for (let i = 0; i < pw; i += 3) R(g, p.riceDark, px + 1 + i, py + 1 + int(rnd, 0, ph - 3), 1, 2);
    R(g, p.bankLight, px, py, pw, 1);
  }
}

function bambooClump(g, p, rnd, cx, cy) {
  disc(g, SHADOW, cx + 2, cy + 2, 6);
  for (let i = 0; i < 7; i += 1) disc(g, i % 2 ? p.bamboo : p.bambooDark, cx + int(rnd, -4, 4), cy + int(rnd, -4, 4), int(rnd, 2, 3));
  for (let i = 0; i < 10; i += 1) {
    const a = rnd() * Math.PI * 2;
    const r = int(rnd, 3, 7);
    R(g, p.bambooLight, cx + Math.round(Math.cos(a) * r), cy + Math.round(Math.sin(a) * r), 2, 1);
  }
}

function buffalo(g, p, rnd, x, y) {
  disc(g, SHADOW, x + 6, y + 9, 5);
  R(g, SHADOW, x + 4, y + 4, 6, 12);
  R(g, p.buffaloDark, x + 1, y + 5, 8, 10);
  R(g, p.buffaloDark, x + 2, y + 4, 6, 12);
  R(g, p.buffalo, x + 2, y + 5, 6, 9);
  R(g, p.buffaloLight, x + 3, y + 6, 2, 6);
  R(g, p.buffaloDark, x + 3, y + 1, 4, 4);
  R(g, p.buffalo, x + 3, y + 1, 4, 3);
  R(g, p.muzzle, x + 3, y, 4, 1);
  R(g, p.buffaloDark, x + 1, y + 2, 2, 1);
  R(g, p.buffaloDark, x + 7, y + 2, 2, 1);
  R(g, p.horn, x + 1, y, 2, 1);
  R(g, p.horn, x + 7, y, 2, 1);
  R(g, p.horn, x, y + 1);
  R(g, p.horn, x + 9, y + 1);
  R(g, p.buffaloDark, x + 5, y + 16, 1, 2);
  if (rnd() < 0.6) { R(g, p.egret, x + 4, y + 9, 2, 1); R(g, p.egret, x + 5, y + 8); }
}

const DEO_NUI = {
  palette: {
    road: '#55585f', speck: '#5e6169', lane: '#f2f0e8', edge: '#f2f0e8',
    rock: '#8a8177', rockShade: '#7a7269', rockDark: '#6a6259', rockLight: '#a99f92', crack: '#4f4943', moss: '#6a8a46', gutter: '#9b9a94', gutterDark: '#77766f',
    slope: '#6f8f4a', slopeDark: '#5a7a3c', rail: '#e2e2e2', post: '#5c5c5c', reflector: '#e0402c',
    pine: '#2f6b3f', pineDark: '#1f4a2c', pineLight: '#4f8d55', valley: '#3f6a45',
    mist: 'rgba(240,244,248,0.3)',
  },
  dark: { road: '#26282e', speck: '#2c2f35', lane: '#c9c7bd', edge: '#c9c7bd', mist: 'rgba(170,190,220,0.18)', reflector: '#ff6a4c' },
  sides: [
    {
      near(g, p, rnd) {
        R(g, p.rock, 0, 0, 43, TILE_H);
        for (let x = 0; x < 43; x += 1) if (x > 30) R(g, x > 37 ? p.rockDark : p.rockShade, x, 0, 1, TILE_H);
        for (let y = int(rnd, 1, 5); y < TILE_H; y += int(rnd, 5, 9)) { const x0 = int(rnd, 0, 10); R(g, p.rockLight, x0, y, int(rnd, 14, 30), 1); R(g, p.rockDark, x0 + 2, y + 1, int(rnd, 10, 24), 1); }
        for (let i = 0; i < 26; i += 1) R(g, pick(rnd, [p.rockDark, p.rockLight, p.rockLight]), int(rnd, 0, 40), int(rnd, 0, 30), int(rnd, 2, 4), int(rnd, 1, 2));
        for (let k = 0; k < 2; k += 1) {
          let cx = int(rnd, 6, 36);
          for (let cy = int(rnd, 0, 10); cy < int(rnd, 18, 31); cy += 1) { R(g, p.crack, cx, cy); if (rnd() < 0.4) cx += int(rnd, -1, 1); }
        }
        if (rnd() < 0.6) { const mx = int(rnd, 2, 30); const my = int(rnd, 2, 24); disc(g, p.moss, mx, my, 3); disc(g, p.slope, mx + 3, my + 2, 2); }
        R(g, SHADOW, 40, 0, 3, TILE_H);
        R(g, p.gutterDark, 43, 0, 1, TILE_H);
        R(g, p.gutter, 44, 0, 4, TILE_H);
        for (let y = 3; y < TILE_H; y += 8) R(g, p.gutterDark, 44, y, 4, 1);
      },
      far(g, p, rnd) {
        R(g, p.pineDark, 0, 0, TILE_W, TILE_H);
        for (let i = 0; i < 9; i += 1) pine(g, p, rnd, int(rnd, 3, 45), int(rnd, 3, 29), int(rnd, 3, 5));
        if (rnd() < 0.4) boulder(g, p, int(rnd, 8, 40), int(rnd, 6, 26), int(rnd, 3, 4));
      },
    },
    {
      near(g, p, rnd) {
        R(g, p.valley, 0, 0, 30, TILE_H);
        for (let i = 0; i < 4; i += 1) pine(g, p, rnd, int(rnd, 3, 26), int(rnd, 3, 29), int(rnd, 3, 4));
        R(g, p.slope, 30, 0, 13, TILE_H);
        for (let i = 0; i < 14; i += 1) R(g, p.slopeDark, int(rnd, 30, 42), int(rnd, 0, 31), 2, 1);
        if (rnd() < 0.5) boulder(g, p, 36, int(rnd, 6, 26), 2);
        R(g, SHADOW, 43, 0, 2, TILE_H);
        R(g, p.rail, 44, 0, 2, TILE_H);
        for (let y = 2; y < TILE_H; y += 8) { R(g, p.post, 43, y, 4, 2); R(g, p.reflector, 46, y, 1, 2); }
        R(g, p.gutter, 46, 0, 2, TILE_H);
      },
      far(g, p, rnd) {
        R(g, p.valley, 0, 0, TILE_W, TILE_H);
        for (let i = 0; i < 6; i += 1) pine(g, p, rnd, int(rnd, 3, 45), int(rnd, 3, 29), int(rnd, 2, 4));
      },
    },
  ],
  overlay(ctx, w, h, t, s, road, p) {
    const clear = p.mist.replace(/[\d.]+\)$/, '0)');
    const drift = (x0, x1, y) => {
      const fade = ctx.createLinearGradient(x0, 0, x1, 0);
      fade.addColorStop(0, p.mist);
      fade.addColorStop(1, clear);
      ctx.fillStyle = fade;
      ctx.fillRect(Math.min(x0, x1), y, Math.abs(x1 - x0), 2);
    };
    for (let i = 0; i < 3; i += 1) {
      const band = 24 + (i % 2) * 10;
      const top = Math.round(((t * 5 + s * 0.35 + (i * h) / 3) % (h + band * 2)) - band);
      for (let k = 2; k < band; k += 2) {
        const sway = Math.round(Math.sin((top + k) * 0.21 + t * 0.6 + i) * 6);
        const reach = (12 + Math.min(k, band - k) * 3 + sway) * 3;
        ctx.globalAlpha = Math.sin((Math.PI * k) / band);
        drift(0, Math.min(road.left, reach), top + k);
        drift(w, Math.max(road.right, w - reach), top + k);
      }
    }
    ctx.globalAlpha = 1;
  },
};

const GARA = {
  palette: {
    road: '#5f6168', speck: '#686a72', lane: '#f2f1ea', edge: '#f2c230',
    floor: '#b9b6ae', joint: '#a29f97', stain: '#8f8b82', hazard: '#f2c230', hazardDark: '#262626',
    tyre: '#25252a', tyreLight: '#4a4a52', chest: '#c8372d', chestDark: '#962820', chestLight: '#e05a4d', drum: '#2f63a8', drumLight: '#4f84c9',
    lift: '#f2c230', liftDark: '#b08a1c', cars: ['#d8dde3', '#c0392b', '#2c6fbb', '#2b2b30', '#e5b52b'], glass: '#33475b',
    roof: '#8e9aa3', roofDark: '#76828b', roofLight: '#a7b2ba', sky: '#c9e3ec', vent: '#5f6a72',
    beacon: '#ff8a1e', beaconOff: '#7a4a1e', glow: 'rgba(255,150,40,0.25)', tube: 'rgba(0,0,0,0)',
  },
  dark: { road: '#2b2d33', speck: '#31343a', lane: '#cfcdc4', edge: '#c9a02a', sky: '#5d86a8', beacon: '#ffa040', glow: 'rgba(255,150,40,0.35)', tube: 'rgba(200,235,255,0.12)', hazard: '#d8ae2c' },
  near(g, p, rnd) {
    R(g, p.floor, 0, 0, TILE_W, TILE_H);
    R(g, p.joint, 0, 0, TILE_W, 1);
    R(g, p.joint, 22, 0, 1, TILE_H);
    for (let i = 0; i < 3; i += 1) { const sx = int(rnd, 2, 36); const sy = int(rnd, 2, 26); disc(g, p.stain, sx, sy, int(rnd, 1, 2)); R(g, p.stain, sx + 2, sy + 1, 2, 1); }
    for (let y = 0; y < TILE_H; y += 1) for (let x = 44; x < TILE_W; x += 1) R(g, (x + y) % 6 < 3 ? p.hazard : p.hazardDark, x, y);
    const item = rnd();
    if (item < 0.35) {
      for (const [lx, ly] of [[6, 5], [6, 24]]) R(g, p.lift, lx, ly, 24, 2);
      R(g, p.liftDark, 6, 6, 24, 1);
      car(g, 8, 11, 20, pick(rnd, p.cars), p.glass);
    } else if (item < 0.6) {
      for (let k = 0; k < int(rnd, 2, 3); k += 1) {
        const tx = 32 + (k % 2) * 6;
        const ty = 5 + k * 8;
        disc(g, SHADOW, tx + 1, ty + 1, 3); disc(g, p.tyre, tx, ty, 3); disc(g, p.tyreLight, tx, ty, 1); R(g, p.tyre, tx, ty);
      }
      R(g, SHADOW, 9, 9, 12, 7); R(g, p.chestDark, 8, 8, 12, 7); R(g, p.chest, 8, 8, 12, 6);
      for (let y = 10; y < 14; y += 2) R(g, p.chestDark, 9, y, 10, 1);
      R(g, p.chestLight, 8, 8, 12, 1);
    } else if (item < 0.8) {
      for (let k = 0; k < 3; k += 1) { const dx = 30 + (k % 2) * 7; const dy = 6 + k * 7; disc(g, SHADOW, dx + 1, dy + 1, 3); disc(g, p.drum, dx, dy, 3); disc(g, p.drumLight, dx - 1, dy - 1, 1); R(g, '#1c3560', dx + 1, dy + 1); }
      car(g, 2, 18, 18, pick(rnd, p.cars), p.glass);
    } else {
      R(g, '#8f949b', 34, 12, 6, 1); R(g, '#8f949b', 33, 11, 1, 3); R(g, '#8f949b', 40, 11, 1, 1);
      R(g, '#d0d3d6', 28, 22, 4, 1); R(g, '#d0d3d6', 31, 21, 1, 3);
    }
  },
  far(g, p, rnd) {
    R(g, p.roof, 0, 0, TILE_W, TILE_H);
    for (let y = 0; y < TILE_H; y += 2) R(g, p.roofDark, 0, y, TILE_W, 1);
    R(g, p.roofLight, 0, 0, TILE_W, 1);
    if (rnd() < 0.6) { const sx = int(rnd, 4, 30); R(g, p.roofDark, sx - 1, 7, 14, 10); R(g, p.sky, sx, 8, 12, 8); R(g, 'rgba(255,255,255,0.35)', sx, 8, 4, 1); }
    if (rnd() < 0.6) { const vx = int(rnd, 4, 42); disc(g, SHADOW, vx + 1, 25, 2); disc(g, p.vent, vx, 24, 2); R(g, p.roofLight, vx - 1, 23); }
  },
  live(ctx, at, y, row, t, p, special, side) {
    const pool = at(4, 26);
    R(ctx, p.tube, pool, y + 6, 26, 20);
    if (hash(row, 5 + side) % 3) return;
    const on = Math.floor(t * 3 + row) % 2 === 0;
    const x = at(17, 2);
    if (on) glow(ctx, p.glow, x + 1, y + 5, 4);
    R(ctx, on ? p.beacon : p.beaconOff, x, y + 4, 2, 2);
  },
};

function boulder(g, p, cx, cy, r) {
  disc(g, SHADOW, cx + 1, cy + 1, r);
  disc(g, p.rockDark, cx, cy, r);
  disc(g, p.rock, cx - 1, cy - 1, r - 1);
  R(g, p.rockLight, cx - r + 1, cy - 1, 2, 1);
}

function triangle(g, color, cx, top, size) {
  for (let r = 0; r < size; r += 1) {
    const half = Math.floor((r * 5) / 8);
    R(g, color, cx - half, top + r, half * 2 + 1, 1);
  }
}

/** A road sign facing the rider on a short post: prohibitory, no entry, warning, mandatory, guide. */
function sign(g, p, kind, cx, top) {
  R(g, SHADOW, cx + 2, top + 6, 3, 10);
  R(g, p.pole, cx, top + 6, 1, 10);
  R(g, p.poleLight, cx, top + 6, 1, 1);
  const cy = top + 5;
  if (kind === 0) { disc(g, '#ffffff', cx, cy, 5); disc(g, p.red, cx, cy, 4); disc(g, '#ffffff', cx, cy, 3); R(g, p.ink, cx - 1, cy - 1, 3, 3); R(g, p.red, cx - 2, cy + 1, 1, 1); R(g, p.red, cx - 1, cy, 1, 1); R(g, p.red, cx + 1, cy - 2, 1, 1); R(g, p.red, cx + 2, cy - 3, 1, 1); R(g, p.red, cx, cy - 1, 1, 1); }
  else if (kind === 1) { disc(g, '#ffffff', cx, cy, 5); disc(g, p.red, cx, cy, 4); R(g, '#ffffff', cx - 3, cy, 7, 2); }
  else if (kind === 2) { triangle(g, p.red, cx, top, 11); triangle(g, p.yellow, cx, top + 3, 6); R(g, p.ink, cx, top + 4, 1, 3); R(g, p.ink, cx, top + 8, 1, 1); }
  else if (kind === 3) { disc(g, '#ffffff', cx, cy, 5); disc(g, p.blue, cx, cy, 4); R(g, '#ffffff', cx, cy - 2, 1, 5); R(g, '#ffffff', cx - 1, cy - 1, 3, 1); R(g, '#ffffff', cx - 2, cy, 1, 1); R(g, '#ffffff', cx + 2, cy, 1, 1); }
  else { R(g, '#ffffff', cx - 5, top, 11, 9); R(g, p.blue, cx - 4, top + 1, 9, 7); R(g, '#ffffff', cx - 2, top + 3, 5, 1); R(g, '#ffffff', cx + 1, top + 2, 1, 3); R(g, '#ffffff', cx - 2, top + 4, 1, 3); }
}

const DAI_LO = {
  palette: {
    road: '#5a5e69', speck: '#636773', lane: '#f4f2ea', edge: '#f4f2ea',
    curb: '#dedbd2', curbDark: '#aaa69d', verge: '#6fb55a', vergeDark: '#5a9a48', walk: '#d9b9a6', walkLine: '#c49f8b',
    hedge: '#3f7f3a', hedgeLight: '#5c9c4a', lawn: '#7cbf5f', lawnDark: '#6aaa4f', flowers: ['#f06292', '#f2c94c', '#ffffff', '#ba68c8'],
    tree: '#4a8b4a', treeDark: '#356b38', treeLight: '#6fb063', path: '#e2d3b4', water: '#5fa8d3', waterLight: '#a8d8f0',
    pole: '#6b7078', poleLight: '#c9ccd0', red: '#d8282b', yellow: '#f5c518', blue: '#1f5fbf', ink: '#1d1d1d',
    lampGlow: 'rgba(0,0,0,0)', lampHead: '#e8e4d0',
  },
  dark: { road: '#292c35', speck: '#2f323c', lane: '#cfcdc2', edge: '#cfcdc2', red: '#b52427', yellow: '#cfa415', blue: '#1d4f9c', lampGlow: 'rgba(255,220,140,0.10)', lampHead: '#ffe9a6' },
  near(g, p, rnd) {
    R(g, p.lawn, 0, 0, TILE_W, TILE_H);
    for (let i = 0; i < 14; i += 1) R(g, p.lawnDark, int(rnd, 0, 22), int(rnd, 0, 31), 2, 1);
    if (rnd() < 0.5) for (let i = 0; i < 10; i += 1) R(g, pick(rnd, p.flowers), int(rnd, 4, 18), int(rnd, 6, 24));
    R(g, p.hedge, 22, 0, 4, TILE_H);
    for (let y = 0; y < TILE_H; y += 3) R(g, p.hedgeLight, 22, y, 2, 1);
    R(g, SHADOW, 26, 0, 1, TILE_H);
    bricks(g, p.walk, p.walkLine, 26, 0, 10, TILE_H, 6);
    R(g, p.verge, 36, 0, 10, TILE_H);
    for (let i = 0; i < 6; i += 1) R(g, p.vergeDark, int(rnd, 36, 45), int(rnd, 0, 31));
    R(g, p.curb, 46, 0, 2, TILE_H);
    R(g, p.curbDark, 47, 0, 1, TILE_H);
    sign(g, p, int(rnd, 0, 4), 41, int(rnd, 4, 14));
  },
  far(g, p, rnd) {
    R(g, p.lawn, 0, 0, TILE_W, TILE_H);
    for (let i = 0; i < 18; i += 1) R(g, p.lawnDark, int(rnd, 0, 46), int(rnd, 0, 31), 2, 1);
    if (rnd() < 0.08) { disc(g, p.curb, 24, 16, 8); disc(g, p.water, 24, 16, 6); disc(g, p.waterLight, 24, 16, 2); R(g, '#ffffff', 24, 15); return; }
    for (const x of [10, 34]) if (rnd() < 0.8) tree(g, p, rnd, x + int(rnd, -2, 2), int(rnd, 7, 24), int(rnd, 5, 7));
  },
  live(ctx, at, y, row, t, p, special, side) {
    if ((row + side) % 2) return;
    const x = at(1, 2);
    glow(ctx, p.lampGlow, x, y + 27, 9);
    R(ctx, p.pole, at(1, 6), y + 26, 6, 1);
    R(ctx, p.lampHead, x, y + 26, 2, 2);
  },
};

const SAN_TAP = {
  palette: {
    road: '#6b6f78', speck: '#747882', lane: '#ffffff', edge: '#f2c94c', check: '#1f1f1f',
    yard: '#a3a7ab', yardDark: '#979ba0', paint: '#f4f4f0', yellow: '#f2c94c', curbRed: '#d8433a', curbWhite: '#f1efe9',
    cone: '#f07a2a', coneLight: '#ffffff', tyre: '#25252a', booth: '#2e6fb8', boothDark: '#1f4f88', board: '#f4f4f0', ink: '#2b2b2b',
    grass: '#7cb45a', grassDark: '#679e49', fence: '#7a8088', tree: '#4a8b4a', treeDark: '#356b38', treeLight: '#6fb063',
    blink: '#ffbf3c', blinkOff: '#6b5a2a', glow: 'rgba(255,191,60,0.2)',
  },
  dark: { road: '#2e3038', speck: '#343640', lane: '#d6d6d0', edge: '#c9a73c', check: '#0f0f12', paint: '#b9b9b2', yellow: '#c9a73c', glow: 'rgba(255,191,60,0.35)' },
  near(g, p, rnd) {
    R(g, p.yard, 0, 0, TILE_W, TILE_H);
    for (let i = 0; i < 16; i += 1) R(g, p.yardDark, int(rnd, 0, 44), int(rnd, 0, 31), 2, 1);
    for (let y = 0; y < TILE_H; y += 4) R(g, (y / 4) % 2 ? p.curbRed : p.curbWhite, 45, y, 3, 4);
    const kind = int(rnd, 0, 4);
    if (kind === 0) {
      R(g, p.paint, 8, 3, 30, 1); R(g, p.paint, 8, 28, 30, 1); R(g, p.paint, 8, 3, 1, 26);
      R(g, p.yellow, 34, 3, 1, 26);
    } else if (kind === 1) {
      for (let a = 0; a < 160; a += 1) {
        const ang = (a / 160) * Math.PI * 2;
        for (const [cy, r] of [[8, 8], [24, 8], [8, 4], [24, 4]]) R(g, r > 4 ? p.paint : p.yellow, 22 + Math.round(Math.cos(ang) * r), cy + Math.round(Math.sin(ang) * r));
      }
    } else if (kind === 2) {
      for (let y = 0; y < TILE_H; y += 1) {
        const x = 10 + Math.abs(((y + 8) % 16) - 8) * 2;
        R(g, p.yellow, x, y); R(g, p.yellow, x + 10, y);
      }
    } else if (kind === 3) {
      for (let y = 3; y < TILE_H; y += 8) {
        R(g, SHADOW, 37, y + 1, 3, 3); R(g, p.cone, 36, y, 3, 3); R(g, p.coneLight, 37, y + 1);
        R(g, SHADOW, 15, y + 5, 3, 3); R(g, p.cone, 14, y + 4, 3, 3); R(g, p.coneLight, 15, y + 5);
      }
      R(g, p.paint, 20, 0, 1, TILE_H);
    } else {
      R(g, SHADOW, 6, 7, 16, 14); R(g, p.boothDark, 4, 5, 16, 14); R(g, p.booth, 4, 5, 15, 13); R(g, 'rgba(255,255,255,0.25)', 4, 5, 15, 1);
      R(g, SHADOW, 31, 9, 10, 8); R(g, p.board, 30, 8, 9, 7); R(g, p.ink, 32, 10, 5, 1); R(g, p.ink, 32, 12, 3, 1);
      for (const ty of [24, 28]) { disc(g, p.tyre, 32, ty, 2); R(g, p.yardDark, 32, ty); }
    }
  },
  far(g, p, rnd) {
    R(g, p.grass, 0, 0, TILE_W, TILE_H);
    for (let i = 0; i < 14; i += 1) R(g, p.grassDark, int(rnd, 0, 46), int(rnd, 0, 31), 2, 1);
    R(g, p.yard, 30, 0, 18, TILE_H);
    for (let y = 0; y < TILE_H; y += 2) R(g, p.fence, 30 + (y % 4 ? 1 : 0), y, 1, 1);
    R(g, p.fence, 29, 0, 1, TILE_H);
    if (rnd() < 0.7) tree(g, p, rnd, int(rnd, 8, 20), int(rnd, 6, 26), int(rnd, 5, 7));
  },
  live(ctx, at, y, row, t, p, special, side) {
    if (hash(row, 11 + side) % 4) return;
    const on = Math.floor(t * 2 + row) % 2 === 0;
    const x = at(28, 2);
    if (on) glow(ctx, p.glow, x + 1, y + 7, 4);
    R(ctx, on ? p.blink : p.blinkOff, x, y + 6, 2, 2);
  },
  roadDecor(ctx, road, y, row, t, p) {
    if (row % 12) return;
    for (let x = road.left + 2; x < road.right - 2; x += 2) for (let k = 0; k < 4; k += 2) R(ctx, ((x - road.left) / 2 + k / 2) % 2 ? p.check : p.lane, x, y + 14 + k, 2, 2);
  },
};

const CAO_TOC = {
  palette: {
    road: '#2a2e3a', speck: '#323645', lane: '#e8e4d0', edge: '#e2b93b', shoulder: '#363a47', rumble: '#4a4f5e',
    verge: '#2b3a3a', vergeDark: '#22302f', rail: '#8e96a6', post: '#4d5361', reflector: '#ffb53c',
    field: '#25313a', fieldDark: '#1f2a32', house: '#3d4350', window: '#ffd27a', town: ['#ffd27a', '#ffe9b0', '#9fd0ff'],
    tree: '#24342f', treeDark: '#1a2622', treeLight: '#30443d',
    pole: '#5a6070', lampHead: '#fff3c4', glow: 'rgba(255,214,130,0.07)', twinkle: '#fff3c4',
  },
  dark: { road: '#1b1e27', speck: '#222632', shoulder: '#252935', rumble: '#353a48', verge: '#18221f', vergeDark: '#131b18', field: '#141c22', fieldDark: '#10171c', house: '#272c36', tree: '#17211e', treeDark: '#101815', treeLight: '#1f2c28', rail: '#6b7282', glow: 'rgba(255,214,130,0.09)' },
  night: true,
  near(g, p, rnd) {
    R(g, p.verge, 0, 0, TILE_W, TILE_H);
    for (let i = 0; i < 16; i += 1) R(g, p.vergeDark, int(rnd, 0, 34), int(rnd, 0, 31), 2, 1);
    if (rnd() < 0.4) tree(g, p, rnd, int(rnd, 6, 24), int(rnd, 6, 26), int(rnd, 4, 6));
    R(g, SHADOW, 34, 0, 1, TILE_H);
    R(g, p.rail, 35, 0, 2, TILE_H);
    for (let y = 1; y < TILE_H; y += 8) { R(g, p.post, 34, y, 4, 2); R(g, p.reflector, 37, y, 1, 1); }
    R(g, p.shoulder, 38, 0, 10, TILE_H);
    for (let y = 0; y < TILE_H; y += 4) R(g, p.rumble, 46, y, 2, 2);
  },
  far(g, p, rnd) {
    R(g, p.field, 0, 0, TILE_W, TILE_H);
    for (let y = 0; y < TILE_H; y += 3) R(g, p.fieldDark, 0, y, TILE_W, 1);
    const kind = rnd();
    if (kind < 0.3) {
      for (let k = 0; k < int(rnd, 1, 3); k += 1) {
        const hx = int(rnd, 2, 36); const hy = int(rnd, 2, 22);
        R(g, p.house, hx, hy, 9, 7); R(g, 'rgba(255,255,255,0.08)', hx, hy, 9, 1);
        if (rnd() < 0.8) R(g, p.window, hx + 2, hy + 3, 1, 1);
        if (rnd() < 0.6) R(g, p.window, hx + 6, hy + 3, 1, 1);
      }
    } else if (kind < 0.5) {
      for (let i = 0; i < 4; i += 1) tree(g, p, rnd, int(rnd, 4, 44), int(rnd, 4, 28), int(rnd, 3, 5));
    } else {
      for (let i = 0; i < 5; i += 1) R(g, pick(rnd, p.town), int(rnd, 2, 45), int(rnd, 2, 29));
      if (rnd() < 0.5) tree(g, p, rnd, int(rnd, 6, 40), int(rnd, 6, 26), 4);
    }
  },
  live(ctx, at, y, row, t, p, special, side) {
    if (hash(row, 13 + side) % 4 === 0) {
      const tx = at(54 + (hash(row, 19 + side) % 36), 1);
      if (Math.sin(t * 3 + row) > 0.3) R(ctx, p.twinkle, tx, y + (hash(row, 17) % 28));
    }
    if ((row + side) % 2) return;
    const pole = at(13, 2);
    R(ctx, p.pole, pole, y + 14, 2, 2);
    R(ctx, p.pole, at(4, 9), y + 14, 9, 1);
    glow(ctx, p.glow, at(1, 1), y + 15, 15);
    R(ctx, p.lampHead, at(2, 3), y + 14, 3, 1);
  },
  roadDecor(ctx, road, y, row, t, p) {
    const on = Math.sin(t * 4 + row) > -0.2;
    for (const x of [road.left + 1, road.right - 2]) R(ctx, on ? p.twinkle : p.edge, x, y + 4, 1, 1);
  },
};

const ART = { 'pho-co': PHO_CO, 'nga-tu': NGA_TU, 'lang-que': LANG_QUE, 'deo-nui': DEO_NUI, gara: GARA, 'dai-lo': DAI_LO, 'san-tap': SAN_TAP, 'cao-toc': CAO_TOC };
const MAP_SEED = Object.fromEntries(Object.keys(ART).map((id, i) => [id, i + 1]));
const palettes = new Map();

/** The colours of map `id`: `road`, `speck`, `lane`, `edge` for the road and its lanes, the rest for the roadside; `dark` gives the night look (Cao tốc đêm is night in both). */
function paletteOf(id, dark) {
  const key = `${id}|${dark}`;
  if (!palettes.has(key)) {
    const art = ART[id];
    const base = dark && !art.night ? Object.fromEntries(Object.entries(art.palette).map(([k, v]) => [k, nightOf(v)])) : art.palette;
    palettes.set(key, dark ? { ...base, ...art.dark } : base);
  }
  return palettes.get(key);
}

/** The road for `lanes` lanes of `laneW` pixels, centred in `w`: two pixels of shoulder each side hold the edge lines. */
function roadOf(w, lanes, laneW = 14) {
  const width = lanes * laneW + 4;
  const left = Math.round((w - width) / 2);
  return { left, right: left + width, lanes };
}

function tile(id, dark, side, kind, variant) {
  const key = `${id}|${dark}|${side}|${kind}|${variant}`;
  if (!tiles.has(key)) {
    const art = ART[id];
    const set = art.sides ? art.sides[side] : art;
    const canvas = document.createElement('canvas');
    canvas.width = TILE_W;
    canvas.height = TILE_H;
    const g = canvas.getContext('2d');
    if (side) { g.translate(TILE_W, 0); g.scale(-1, 1); }
    set[kind](g, paletteOf(id, dark), mulberry32(hash(MAP_SEED[id], side, kind.length, variant)));
    tiles.set(key, canvas);
  }
  return tiles.get(key);
}

/** Every tile row on screen: its index along the road (forward is up) and the y of its top. */
function rowsOf(scroll, h, size) {
  const rows = [];
  for (let row = Math.floor(scroll / size); row <= Math.floor((scroll + h) / size); row += 1) rows.push({ row, y: h - (row + 1) * size + scroll });
  return rows;
}

const speckles = new Map();
function speckle(p) {
  if (!speckles.has(p)) {
    const canvas = document.createElement('canvas');
    canvas.width = TILE_H;
    canvas.height = TILE_H;
    const g = canvas.getContext('2d');
    const rnd = mulberry32(99);
    for (let i = 0; i < 40; i += 1) R(g, p.speck, Math.floor(rnd() * TILE_H), Math.floor(rnd() * TILE_H), rnd() < 0.3 ? 2 : 1, 1);
    speckles.set(p, canvas);
  }
  return speckles.get(p);
}

/** The road of map `id` between `road.left` and `road.right`: asphalt, edge lines, dashed lane lines, and the map's own markings (zebra crossings, start lines, cat's eyes); call before `drawRoadside`. */
export function drawRoad(ctx, id, scrollY, w, h, t, { road, dark }) {
  const p = paletteOf(id, dark);
  const s = Math.round(scrollY);
  const width = road.right - road.left;
  R(ctx, p.road, road.left, 0, width, h);
  const texture = speckle(p);
  for (const { y } of rowsOf(s, h, TILE_H)) for (let x = road.left; x < road.right; x += TILE_H) ctx.drawImage(texture, 0, 0, Math.min(TILE_H, road.right - x), TILE_H, x, y, Math.min(TILE_H, road.right - x), TILE_H);
  R(ctx, p.edge, road.left + 1, 0, 1, h);
  R(ctx, p.edge, road.right - 2, 0, 1, h);
  const lane = (width - 4) / road.lanes;
  for (const { y } of rowsOf(s, h, DASH)) for (let i = 1; i < road.lanes; i += 1) R(ctx, p.lane, road.left + 2 + Math.round(i * lane) - 1, y, lane >= 18 ? 2 : 1, DASH / 2);
  const decor = ART[id].roadDecor;
  if (decor) for (const { row, y } of rowsOf(s, h, TILE_H)) decor(ctx, road, y, row, t, p);
}

/** Both roadsides of map `id` for a road scrolled `scrollY` pixels forward at `t` seconds: near tiles against the kerb, far tiles out to the canvas edge, then the moving bits (lanterns, traffic lights, lamps, mist, fireflies). */
export function drawRoadside(ctx, id, scrollY, w, h, t, { road, dark }) {
  const art = ART[id];
  const p = paletteOf(id, dark);
  const s = Math.round(scrollY);
  const edges = [road.left, road.right];
  for (const { row, y } of rowsOf(s, h, TILE_H)) {
    const special = Boolean(art.special?.(row));
    for (const side of [0, 1]) {
      const room = side ? w - road.right : road.left;
      for (let col = 0; col * TILE_W < room; col += 1) {
        const kind = (col ? 'far' : 'near') + (special ? 'Special' : '');
        const variant = hash(MAP_SEED[id], row, col, side) % VARIANTS;
        ctx.drawImage(tile(id, dark, side, kind, variant), side ? road.right + col * TILE_W : road.left - (col + 1) * TILE_W, y);
      }
      if (art.live) {
        const edge = edges[side];
        const at = side ? (offset) => edge + offset : (offset, width) => edge - offset - width;
        art.live(ctx, at, y, row, t, p, special, side);
      }
    }
  }
  art.overlay?.(ctx, w, h, t, s, road, p);
}

/** Road and roadsides together, the road centred with `lanes` lanes: for previews. */
export function drawScene(ctx, id, scrollY, w, h, t, { lanes = 3, laneW, dark }) {
  const road = roadOf(w, lanes, laneW);
  drawRoad(ctx, id, scrollY, w, h, t, { road, dark });
  drawRoadside(ctx, id, scrollY, w, h, t, { road, dark });
  return road;
}

const ITEM_ART = {
  pothole: ['..aaa.aa..', '.abbbbbba.', 'abbcccccba', '.bcccccbba', 'abbbbbbba.', '..aa.aaa..'],
  cone: ['...o...', '..ooo..', '..www..', '.ooooo.', '.wwwww.', 'ooooooo', 'kkkkkkk'],
  fuel: ['.kk.....', 'krrrrrr.', 'rrhrrrrr', 'rhrrrkrr', 'rrrrkrrr', 'rrrkrrrr', 'rrrrrrrr', '.rrrrrr.'],
};
const CONE = { day: '#f07a2a', night: '#ff8a3a' };
const FUEL = { day: '#d6402e', night: '#ff5a44' };
const GLINT = '#fff6c2';

const rgbOf = (hex) => { const value = parseInt(hex.slice(1), 16); return [value >> 16, (value >> 8) & 255, value & 255]; };
const hexOf = (rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
const shade = (hex, k) => hexOf(rgbOf(hex).map((c) => c * k));
const mix = (hex, other, k) => { const to = rgbOf(other); return hexOf(rgbOf(hex).map((c, i) => c + (to[i] - c) * k)); };

/** The colours of the items on map `id`: an ổ gà sunk into its asphalt with a broken pale rim, a cone striped and a fuel can lit with its lane paint, both brighter at night. */
function itemColors(id, dark) {
  const p = paletteOf(id, dark);
  const glow = dark ? 'night' : 'day';
  return { a: mix(p.road, p.lane, 0.45), b: shade(p.road, 0.55), c: shade(p.road, 0.4), o: CONE[glow], w: p.lane, k: shade(p.road, 0.5), r: FUEL[glow], h: p.lane };
}

/**
 * An item on the road of map `id` in pixel art at twice the scene's pixel, centred on (`x`, `y`) with its shadow: `pothole` (ổ gà), `cone` (nón giao thông) or `fuel` (can xăng);
 * `alpha` fades it in, and can xăng glints at `t` seconds unless `still` (reduced motion).
 */
export function drawItem(ctx, id, { kind, x, y, alpha }, t, { dark, still }) {
  const rows = ITEM_ART[kind];
  const colors = itemColors(id, dark);
  const left = Math.round(x - rows[0].length);
  const top = Math.round(y - rows.length);
  ctx.globalAlpha = alpha;
  if (kind !== 'pothole') R(ctx, SHADOW, left + 2, top + rows.length * 2, rows[0].length * 2, 2);
  rows.forEach((row, dy) => [...row].forEach((cell, dx) => { if (cell !== '.') R(ctx, colors[cell], left + dx * 2, top + dy * 2, 2, 2); }));
  if (kind === 'fuel' && (still || Math.sin(t * 8) > 0)) {
    const sx = left + rows[0].length * 2;
    R(ctx, GLINT, sx, top - 5, 1, 5);
    R(ctx, GLINT, sx - 2, top - 3, 5, 1);
  }
  ctx.globalAlpha = 1;
}
