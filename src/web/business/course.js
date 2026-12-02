/** Course geometry from course.json, as pure functions: sampling the SVG route, road sides, car corners, line crossings, slope height. */

const COMMAND = /[MLHVACSQ][^MLHVACSQ]*/g;
const ARITY = { M: 2, L: 2, H: 1, V: 1, A: 7, C: 6, S: 4, Q: 4 };
const CURVE_STEPS = 100;
const CELL = 4;

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function arcCurve([x1, y1], [rxIn, ryIn, deg, large, sweep, x2, y2]) {
  const phi = (deg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const xp = cos * dx + sin * dy;
  const yp = -sin * dx + cos * dy;
  const grow = Math.sqrt(Math.max(1, (xp * xp) / (rxIn * rxIn) + (yp * yp) / (ryIn * ryIn)));
  const rx = Math.abs(rxIn) * grow;
  const ry = Math.abs(ryIn) * grow;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  const coef = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den));
  const cxp = (coef * rx * yp) / ry;
  const cyp = (-coef * ry * xp) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const angle = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const start = angle(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let sweepAngle = angle((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!sweep && sweepAngle > 0) sweepAngle -= 2 * Math.PI;
  if (sweep && sweepAngle < 0) sweepAngle += 2 * Math.PI;
  return (t) => {
    const a = start + sweepAngle * t;
    return [cx + rx * Math.cos(a) * cos - ry * Math.sin(a) * sin, cy + rx * Math.cos(a) * sin + ry * Math.sin(a) * cos];
  };
}

const cubic = (p0, p1, p2, p3) => (t) => {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
};
const quadratic = (p0, p1, p2) => (t) => [0, 1].map((k) => (1 - t) * (1 - t) * p0[k] + 2 * (1 - t) * t * p1[k] + t * t * p2[k]);

/** An absolute SVG path (M L H V A C S Q) as pieces: `{ curve: false, from, to }` for straights, `{ curve: true, at(t) }` for curves. */
export function pathPieces(d) {
  const pieces = [];
  let cur = [0, 0];
  let lastControl = null;
  for (const command of d.match(COMMAND)) {
    const type = command[0];
    const numbers = command.slice(1).trim().split(/[\s,]+/).map(Number);
    for (let i = 0; i < numbers.length; i += ARITY[type]) {
      const n = numbers.slice(i, i + ARITY[type]);
      const from = cur;
      let control = null;
      if (type === 'M') cur = n;
      else if (type === 'L' || type === 'H' || type === 'V') {
        cur = type === 'L' ? n : type === 'H' ? [n[0], cur[1]] : [cur[0], n[0]];
        pieces.push({ curve: false, from, to: cur });
      } else if (type === 'A') {
        cur = n.slice(5);
        pieces.push({ curve: true, at: arcCurve(from, n) });
      } else if (type === 'Q') {
        cur = n.slice(2);
        pieces.push({ curve: true, at: quadratic(from, n.slice(0, 2), cur) });
      } else {
        const first = type === 'C' ? n.slice(0, 2) : lastControl ? [2 * from[0] - lastControl[0], 2 * from[1] - lastControl[1]] : from;
        control = n.slice(-4, -2);
        cur = n.slice(-2);
        pieces.push({ curve: true, at: cubic(from, first, control, cur) });
      }
      lastControl = control;
    }
  }
  return pieces;
}

function byLength(poly, step) {
  const out = [poly[0]];
  let along = 0;
  let next = step;
  for (let i = 1; i < poly.length; i += 1) {
    const length = dist(poly[i - 1], poly[i]);
    while (next <= along + length) {
      out.push(lerp(poly[i - 1], poly[i], (next - along) / length));
      next += step;
    }
    along += length;
  }
  out.push(poly.at(-1));
  return out;
}

/** Points along an SVG path: curves every `step` metres by arc length; straights split every `step` when `straights`, else only their end. */
export function samplePath(d, step, straights = true) {
  const out = [];
  let chunk = [];
  const flush = () => {
    if (!chunk.length) return;
    out.push(...byLength(chunk, step).slice(1));
    chunk = [];
  };
  for (const piece of pathPieces(d)) {
    if (!out.length) out.push(piece.curve ? piece.at(0) : piece.from);
    if (piece.curve) {
      if (!chunk.length) chunk.push(out.at(-1));
      for (let k = 1; k <= CURVE_STEPS; k += 1) chunk.push(piece.at(k / CURVE_STEPS));
      continue;
    }
    flush();
    const count = straights ? Math.max(1, Math.ceil(dist(piece.from, piece.to) / step)) : 1;
    for (let k = 1; k <= count; k += 1) out.push(lerp(piece.from, piece.to, k / count));
  }
  flush();
  return out.filter((p, i) => !i || dist(out[i - 1], p) > 0.01);
}

/** Round every corner sharper than ~30° with a curve of radius `r`, as the autopilot drives it. */
export function filletPath(raw, r) {
  const out = [raw[0]];
  for (let i = 1; i < raw.length - 1; i += 1) {
    const [a, b, c] = [raw[i - 1], raw[i], raw[i + 1]];
    const t1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const t2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    const turn = wrapAngle(t2 - t1);
    if (Math.abs(turn) < 0.5) {
      out.push(b);
      continue;
    }
    const cut = r * Math.tan(Math.abs(turn) / 2);
    const p0 = [b[0] - Math.cos(t1) * cut, b[1] - Math.sin(t1) * cut];
    const p1 = [b[0] + Math.cos(t2) * cut, b[1] + Math.sin(t2) * cut];
    for (let k = 0; k <= 12; k += 1) out.push(lerp(lerp(p0, b, k / 12), lerp(b, p1, k / 12), k / 12));
  }
  out.push(raw.at(-1));
  return out;
}

/** Points every `step` metres along a polyline. */
export function resample(pts, step) {
  const out = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const length = dist(pts[i - 1], pts[i]);
    let t = step - carry;
    while (t <= length) {
      out.push(lerp(pts[i - 1], pts[i], t / length));
      t += step;
    }
    carry = length - (t - step);
  }
  return out;
}

export function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function nearestIndex(pts, [x, y]) {
  let best = 0;
  let bestDistance = Infinity;
  pts.forEach(([px, py], i) => {
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  });
  return best;
}

/** Width of the extra left lane at every route point: full on two-lane spans, tapering over `taperIn`/`taperOut` metres. */
function extraLane(pts, lanes) {
  const along = [0];
  pts.forEach((p, i) => { if (i) along.push(along[i - 1] + dist(pts[i - 1], p)); });
  const spans = lanes.twoLane.map(({ from, to, taperIn, taperOut }) => [along[nearestIndex(pts, from)], along[nearestIndex(pts, to)], taperIn, taperOut]);
  return along.map((s) => Math.max(0, ...spans.map(([a, b, tin, tout]) => (s < a || s > b ? 0 : lanes.width * Math.min(1, tin ? (s - a) / tin : 1, tout ? (b - s) / tout : 1)))));
}

/** The route and every branch sampled every `step` metres, each point with the width of the extra left lane there (branches are two-lane throughout). */
export function roadOutline(course, step) {
  const route = samplePath(course.route, step);
  return [
    { pts: route, ext: extraLane(route, course.lanes) },
    ...course.branches.map((d) => {
      const pts = samplePath(d, step);
      return { pts, ext: pts.map(() => course.lanes.width) };
    }),
  ];
}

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

/** Ground height in metres: up the slope at `grade`, flat on top, then down; zero off the slope. */
export function heightAt(course, x, y) {
  const slope = course.exercises.find((e) => e.slope)?.slope;
  if (!slope) return 0;
  const { foot: [fx, fy], dir: [dx, dy], up, top, down, grade, width } = slope;
  const s = (x - fx) * dx + (y - fy) * dy;
  const lateral = Math.abs((y - fy) * dx - (x - fx) * dy);
  if (lateral > width / 2 || s < 0 || s > up + top + down) return 0;
  return Math.min(s, up, up + top + down - s) * grade;
}

/** The traffic light colour `t` seconds into the course's light cycle `[[colour, seconds], …]`. */
export function lightPhase(course, t) {
  const { cycle } = course.exercises.find((e) => e.cycle);
  let left = t % cycle.reduce((sum, [, seconds]) => sum + seconds, 0);
  for (const [colour, seconds] of cycle.slice(0, -1)) {
    if (left < seconds) return colour;
    left -= seconds;
  }
  return cycle.at(-1)[0];
}

const TRACK_AHEAD = 7;
const TRACK_STEP = 0.2;

/** Where the four wheels (front left, front right, rear left, rear right) go over the next 7 m at a fixed steer, backwards when `reverse`. */
export function wheelPaths(car, { x, y, h }, steer, reverse) {
  const half = car.wheelbase / 2;
  const track = car.track / 2;
  const ds = reverse ? -TRACK_STEP : TRACK_STEP;
  const axles = [];
  let [rx, ry, a] = [x - Math.cos(h) * half, y - Math.sin(h) * half, h];
  for (let s = 0; s <= TRACK_AHEAD + 1e-9; s += TRACK_STEP) {
    axles.push([rx, ry, a]);
    rx += Math.cos(a) * ds;
    ry += Math.sin(a) * ds;
    a += (ds / car.wheelbase) * Math.tan(steer);
  }
  return [[car.wheelbase, -track], [car.wheelbase, track], [0, -track], [0, track]].map(([lx, ly]) => axles.map(([px, py, ha]) => [px + Math.cos(ha) * lx - Math.sin(ha) * ly, py + Math.sin(ha) * lx + Math.cos(ha) * ly]));
}

const STOP_AHEAD = 15;
const FACING = 0.7;

/** Metres from the front bumper to the nearest stop line the car is heading into within 15 m, or null. */
export function stopGap(course, pose) {
  const [fx, fy] = corners(course.car, pose).front;
  const heading = [Math.cos(pose.h), Math.sin(pose.h)];
  const gaps = course.exercises.flatMap((e) => e.lines.stop ?? []).flatMap(([x1, y1, x2, y2]) => {
    const [dx, dy] = [x2 - x1, y2 - y1];
    const length = Math.hypot(dx, dy);
    const normal = [-dy / length, dx / length];
    const facing = heading[0] * normal[0] + heading[1] * normal[1];
    if (Math.abs(facing) < FACING) return [];
    const ahead = ((x1 - fx) * normal[0] + (y1 - fy) * normal[1]) / facing;
    const along = ((fx + heading[0] * ahead - x1) * dx + (fy + heading[1] * ahead - y1) * dy) / (length * length);
    return ahead >= 0 && ahead <= STOP_AHEAD && along >= 0 && along <= 1 ? [ahead] : [];
  });
  return gaps.length ? Math.min(...gaps) : null;
}
