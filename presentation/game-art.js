/** Chạy Bằng Lái pixel art, drawn in code on a low-resolution canvas: the map's road and roadsides (`theme`), the answer gates and the rider (`rider`). */

/** Width of one lane in low-resolution pixels; the road is `lanes × LANE` wide. */
export const LANE = 28;
/** The low-resolution width the scene aims for; the page scales it up by a whole number. */
const TARGET_WIDTH = 150;

const PALETTE_VARS = ['gate', 'gate-ink', 'post', 'ok', 'bad', 'spark', 'bonus'];

/** The gate and spark colours from the `--g-*` custom properties of `element` (dark or light with the page theme). */
export function readPalette(element) {
  const style = getComputedStyle(element);
  return Object.fromEntries(PALETTE_VARS.map((name) => [name, style.getPropertyValue(`--g-${name}`).trim()]));
}

const DIGITS = {
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['##.', '..#', '.#.', '..#', '##.'],
  4: ['#.#', '#.#', '###', '..#', '..#'],
};

function digit(g, n, x, y) {
  DIGITS[n].forEach((row, dy) => {
    for (let dx = 0; dx < 3; dx += 1) if (row[dx] === '#') g.fillRect(x + dx, y + dy, 1, 1);
  });
}

/** A row of answer gates across the road at height `y`: one per lane, numbered 1… from the left; after the answer the right gate turns `ok` and a wrong choice `bad`. */
function gates(g, palette, gate, left, width) {
  const laneWidth = width / gate.lanes;
  const y = Math.round(gate.y);
  g.fillStyle = palette.post;
  g.fillRect(left, y, Math.round(width), 2);
  for (let lane = 0; lane < gate.lanes; lane += 1) {
    const x = Math.round(left + lane * laneWidth);
    const n = lane + 1;
    g.fillStyle = palette.post;
    g.fillRect(x, y - 6, 2, 8);
    const plate = n === gate.right ? 'ok' : n === gate.chosen ? 'bad' : 'gate';
    const cx = Math.round(x + laneWidth / 2);
    g.fillStyle = palette[plate];
    g.fillRect(cx - 4, y - 9, 9, 9);
    g.fillStyle = palette['gate-ink'];
    digit(g, n, cx - 1, y - 7);
  }
  g.fillStyle = palette.post;
  g.fillRect(Math.round(left + width) - 2, y - 6, 2, 8);
}

/** The checkered Về đích banner over the gates at height `y`, on two tall posts. */
function banner(g, palette, y, left, width) {
  const top = Math.round(y) - 18;
  g.fillStyle = palette.post;
  g.fillRect(left - 1, top, 2, 20);
  g.fillRect(left + width - 1, top, 2, 20);
  for (let x = 0; x < width; x += 2) {
    for (let row = 0; row < 2; row += 1) {
      g.fillStyle = (x / 2 + row) % 2 ? palette['gate-ink'] : palette.post;
      g.fillRect(left + x, top + row * 2, 2, 2);
    }
  }
}

/**
 * One frame of the run on the low-resolution context `g` (`w` × `h`).
 * `scene`: `{ scroll, roadWidth, lanes, bikeX, bikeY, gate: null | { y, lanes, right, chosen, finish }, sparks: [{ x, y, life }] (around the rider), items: [{ kind, x, y, alpha }], bonus, palette, theme, item, rider }`.
 * `theme(g, scroll, w, h, t, road)` paints the map (road and roadsides) for `road` `{ left, right, lanes }`, tinted when `bonus` (đường thưởng); `item(g, item, t)` paints an item on the road;
 * `rider(g, x, y)` draws the rider centred on (`x`, `y`); a gate with `finish` carries the Về đích banner.
 */
export function drawScene(g, w, h, scene, t) {
  const { palette } = scene;
  const left = Math.round((w - scene.roadWidth) / 2);
  const right = left + Math.round(scene.roadWidth);
  scene.theme(g, scene.scroll, w, h, t, { left, right, lanes: scene.lanes });
  if (scene.bonus) {
    g.fillStyle = palette.bonus;
    g.fillRect(left, 0, right - left, h);
  }
  for (const item of scene.items) scene.item(g, item, t);
  if (scene.gate) gates(g, palette, scene.gate, left, right - left);
  if (scene.gate?.finish) banner(g, palette, scene.gate.y, left, right - left);
  scene.rider(g, scene.bikeX, scene.bikeY);
  g.fillStyle = palette.spark;
  for (const spark of scene.sparks) if (spark.life > 0) g.fillRect(Math.round(scene.bikeX + spark.x), Math.round(scene.bikeY + spark.y), 1 + Math.round(spark.life), 1 + Math.round(spark.life));
}

/** Size `canvas` to its box in device pixels and give the low-resolution buffer it is scaled up from by a whole number. */
export function fitCanvas(canvas, buffer) {
  const ratio = devicePixelRatio || 1;
  const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
  const scale = Math.max(1, Math.floor(width / TARGET_WIDTH));
  canvas.width = width;
  canvas.height = height;
  buffer.width = Math.ceil(width / scale);
  buffer.height = Math.ceil(height / scale);
  return { scale, ratio, w: buffer.width, h: buffer.height };
}

/** Copy the buffer onto the canvas at a whole-number scale, without smoothing, shifted `shake` pixels sideways. */
export function present(canvas, buffer, scale, shake) {
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(buffer, Math.round(shake * scale), 0, buffer.width * scale, buffer.height * scale);
}
