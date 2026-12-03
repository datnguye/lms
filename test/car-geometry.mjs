/** Where the exam car stands against the painted lines, bays and air tubes: the checks of the sample path run on these. */
import { roadOutline } from '../src/web/business/course.js';

const CELL = 4;
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The road as segments in a grid: `side(x, y)` gives the lateral distance `out` from the right-lane centreline (left side counts past the extra lane). */
export function createRoad(course) {
  const grid = new Map();
  for (const { pts, ext } of roadOutline(course, 0.5)) {
    for (let i = 1; i < pts.length; i += 1) {
      const [a, b] = [pts[i - 1], pts[i]];
      const pad = 3 + Math.max(ext[i - 1], ext[i]);
      const cells = (k) => [Math.floor((Math.min(a[k], b[k]) - pad) / CELL), Math.floor((Math.max(a[k], b[k]) + pad) / CELL)];
      const [[x0, x1], [y0, y1]] = [cells(0), cells(1)];
      for (let cx = x0; cx <= x1; cx += 1) {
        for (let cy = y0; cy <= y1; cy += 1) {
          const key = `${cx},${cy}`;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push([a[0], a[1], b[0] - a[0], b[1] - a[1], ext[i - 1], ext[i]]);
        }
      }
    }
  }
  return {
    side(x, y) {
      let out = Infinity;
      for (const [ax, ay, dx, dy, e0, e1] of grid.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []) {
        const length = Math.hypot(dx, dy);
        const along = ((x - ax) * dx + (y - ay) * dy) / length;
        const past = along < 0 ? -along : along > length ? along - length : 0;
        const s = ((y - ay) * dx - (x - ax) * dy) / length;
        const lateral = s >= 0 ? s : -s - (e0 + (e1 - e0) * Math.max(0, Math.min(1, along / length)));
        out = Math.min(out, past > 0 ? Math.hypot(past, Math.max(0, lateral)) : lateral);
      }
      return Math.min(9, out);
    },
  };
}

/** Front bumper, axles, the four wheels (front left, front right, rear left, rear right) and body corners of the car at a pose (heading in radians). */
export function corners(car, { x, y, h }) {
  const f = [Math.cos(h), Math.sin(h)];
  const r = [-Math.sin(h), Math.cos(h)];
  const at = (lx, ly) => [x + f[0] * lx + r[0] * ly, y + f[1] * lx + r[1] * ly];
  const [half, axle, track, side] = [car.length / 2, car.wheelbase / 2, car.track / 2, car.width / 2];
  return {
    front: at(half, 0),
    axle: at(axle, 0),
    rearAxle: at(-axle, 0),
    wheels: [at(axle, -track), at(axle, track), at(-axle, -track), at(-axle, track)],
    box: [at(half, -side), at(half, side), at(-half, -side), at(-half, side)],
  };
}

export const inRect = ([x, y], [a, b, c, e]) => x >= a && x <= c && y >= b && y <= e;

/** Metres from each side's tyre edge to the inner edge of the limit line; null on a side with a wheel in an open area (bays, backup, crossroads). */
export function wheelGaps(course, road, pose) {
  const { wheels } = corners(course.car, pose);
  const inner = (course.lanes.width - course.lanes.line) / 2 - course.car.tyre / 2;
  const side = (i, j) => {
    const pair = [wheels[i], wheels[j]];
    return pair.some((w) => course.open.some((r) => inRect(w, r))) ? null : Math.min(...pair.map((w) => inner - road.side(...w)));
  };
  return { left: side(0, 2), right: side(1, 3) };
}

function segmentDistance(p, [x1, y1, x2, y2]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((p[0] - x1) * dx + (p[1] - y1) * dy) / (dx * dx + dy * dy)));
  return dist(p, [x1 + dx * t, y1 + dy * t]);
}

/** Metres from the nearest tyre edge to the nearest air tube edge. */
export function tubeGap(course, pose) {
  const { wheels } = corners(course.car, pose);
  const tubes = course.exercises.flatMap((e) => e.tubes ?? []);
  return Math.min(...wheels.flatMap((w) => tubes.map((t) => segmentDistance(w, t)))) - course.tubeWidth / 2 - course.car.tyre / 2;
}

/** The segment a→b crosses the line [x1, y1, x2, y2] (touching the start counts, the end does not). */
export function crossedLine(a, b, [x1, y1, x2, y2]) {
  const d = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return d(a, b, [x1, y1]) * d(a, b, [x2, y2]) <= 0 && d([x1, y1], [x2, y2], a) * d([x1, y1], [x2, y2], b) < 0;
}
