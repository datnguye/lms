/** Sa hình mini as pure functions: a vehicle at constant speed steered left or right along one exercise of the course, its wheels judged against the painted lines with the simulator rule set's faults. Time comes in as seconds from the page; every call returns a new ride. */
import { roadOutline, samplePath } from './course.js';
import { buildPath } from './path.js';
import { findFault } from './rehearsal.js';

const EXERCISES = { motorbike: [1, 3], car: [6] };
const SPEEDS = { motorbike: [1.2, 2.2, 2.8], car: [1.4, 2, 2.6] };
const BIKE = { length: 1.9, width: 0.7, wheelbase: 1.25, track: 0, tyre: 0.1, turnRadius: 2 };
const STEER_SECONDS = { motorbike: 0.25, car: 0.4 };
const RAMP_SECONDS = 0.6;
const OUT_METRES = { motorbike: 2, car: 3 };
const OUT_FAULT = { motorbike: 'out', car: 'wrongShape' };
const LOST_FAULT = { motorbike: 'unfinished', car: 'wrongShape' };
const MARK_KINDS = ['line', 'bar'];
const RUN_UP = 30;
const WINDOW = 25;
const BACK = 10;
const STUCK_SECONDS = 8;
const FINISH = 2;
const NEAR = 6;
const SUB_STEP = 1 / 60;
const CENTRING = 0.4;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const kindOf = (course) => (course.kind === 'motorbike' ? 'motorbike' : 'car');
const pairs = (pts) => pts.slice(1).map((b, i) => [...pts[i], ...b]);

function nearestBetween(pts, low, high, [x, y]) {
  let best = low;
  let bestDistance = Infinity;
  for (let i = low; i <= Math.min(high, pts.length - 1); i += 1) {
    const d = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2;
    if (d < bestDistance) [best, bestDistance] = [i, d];
  }
  return best;
}

function segmentDistance([x, y], [x1, y1, x2, y2]) {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - x1 - dx * t, y - y1 - dy * t);
}

function crosses([ax, ay, bx, by], [cx, cy, dx, dy]) {
  const side = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
  return side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) <= 0 && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) <= 0;
}

/** A mark's `d` (M and L, maybe closed with Z) as its corner points. */
function markPoints(d) {
  const open = d.replace(/\s*Z\s*$/i, '');
  const pts = samplePath(open, 1, false);
  return open === d ? pts : [...pts, pts[0]];
}

/** The lines and bars near the exercise, without those the sample path crosses or touches on purpose (the start line). */
function markEdges(course, points) {
  const route = pairs(points);
  const near = ([x, y]) => points.some(([px, py]) => Math.hypot(px - x, py - y) < NEAR);
  return course.marks.flatMap(({ kind, d }, key) => {
    if (!MARK_KINDS.includes(kind)) return [];
    const segs = pairs(markPoints(d));
    const crossed = segs.some((s) => route.some((r) => crosses(s, r)));
    return !crossed && segs.some(([x, y]) => near([x, y])) ? [{ id: kind, key, segs }] : [];
  });
}

/** The road's centreline near the stretch, as segments with the extra left lane at both ends, for the car's limit lines. */
function roadSegments(course, points) {
  const { pts, ext } = roadOutline(course, 0.5)[0];
  const near = ([x, y]) => points.some(([px, py]) => Math.hypot(px - x, py - y) < NEAR);
  return pts.slice(1).flatMap((b, i) => {
    const a = pts[i];
    return near(a) && near(b) ? [[a[0], a[1], b[0] - a[0], b[1] - a[1], ext[i], ext[i + 1]]] : [];
  });
}

/** How far a point is past the right limit line (`right`) or the left one, as `createRoad` in the tests measures it: the nearest road segment wins. */
function lateral(segs, [x, y]) {
  let best = { out: Infinity, key: 'right' };
  for (const [ax, ay, dx, dy, e0, e1] of segs) {
    const length = Math.hypot(dx, dy);
    const along = ((x - ax) * dx + (y - ay) * dy) / length;
    const past = along < 0 ? -along : along > length ? along - length : 0;
    const s = ((y - ay) * dx - (x - ax) * dy) / length;
    const side = s >= 0 ? s : -s - (e0 + (e1 - e0) * clamp(along / length, 0, 1));
    const out = past > 0 ? Math.hypot(past, Math.max(0, side)) : side;
    if (out < best.out) best = { out, key: s >= 0 ? 'right' : 'left' };
  }
  return best;
}

/** The exercises of the course Sa hình mini can ride: motorbike 1 (hình số 8) and 3 (vạch cản), car 6 (quanh co) when its trajectory is there. */
export function rideExercises(course) {
  if (!course?.path) return [];
  const kind = kindOf(course);
  return EXERCISES[kind].filter((no) => course.exercises.some((e) => e.no === no) && (kind === 'motorbike' || Boolean(course.path.trajectories?.[`ex${no}`])));
}

/** Metres per second at each level (Chậm, Vừa, Nhanh): the vehicle runs at one constant speed. */
export const rideSpeeds = (course) => SPEEDS[kindOf(course)];

/** What a ride of exercise `no` needs, computed once: the sample path stretch, the vehicle, the lines its wheels must not touch. */
export function rideTrack(course, no) {
  const kind = kindOf(course);
  const moto = kind === 'motorbike';
  const { poses } = buildPath(course);
  let path;
  if (moto) path = poses.filter((p) => p.seg === no - 1);
  else {
    const [[x, y], ...rest] = course.path.trajectories[`ex${no}`];
    const first = poses.findIndex((p) => p.fixed && p.x === x && p.y === y);
    path = poses.slice(Math.max(0, first - RUN_UP), first + rest.length + 1);
  }
  path = path.map(({ x, y, h }) => ({ x, y, h }));
  const points = path.map(({ x, y }) => [x, y]);
  const vehicle = moto ? BIKE : course.car;
  return {
    kind, no, path, points, vehicle, steerMax: Math.atan(vehicle.wheelbase / (Math.sqrt(vehicle.turnRadius ** 2 - vehicle.wheelbase ** 2) - vehicle.track / 2)),
    edges: moto ? markEdges(course, points) : [],
    road: moto ? null : { segs: roadSegments(course, points), limit: (course.lanes.width - course.lanes.line - vehicle.tyre) / 2 },
  };
}

/** The wheels' contact points at a pose: front left, front right, rear left, rear right (a motorbike's pairs coincide). */
function wheels(vehicle, { x, y, h }) {
  const [c, s] = [Math.cos(h), Math.sin(h)];
  const [a, t] = [vehicle.wheelbase / 2, vehicle.track / 2];
  return [[a, -t], [a, t], [-a, -t], [-a, t]].map(([lx, ly]) => [x + c * lx - s * ly, y + s * lx + c * ly]);
}

/** A new ride at the start of the track under a simulator rule set, at level 1…3 (`rideSpeeds`). Đình chỉ: more than 2 m (motorbike) or 3 m (car) off the sample path, 2 m back along it, or 8 s without getting further. */
export function startRide(track, rule, level) {
  const { x, y, h } = track.path[0];
  const heldFault = findFault(rule, track.no, 'lineHeld');
  return {
    track, rule, level, speed: SPEEDS[track.kind][level - 1], heldEvery: heldFault ? Number.parseInt(heldFault.every, 10) : null,
    t: 0, x, y, h, steer: 0, input: 0, pressed: 0, index: 0, far: 0, farAt: 0, touching: [], held: 0, score: rule.start, faults: [], end: null,
  };
}

function judge(ride, ids) {
  let { score, end } = ride;
  const faults = [...ride.faults];
  for (const id of ids) {
    const fault = findFault(ride.rule, ride.track.no, id);
    faults.push({ id, text: fault.text, points: fault.points, t: ride.t });
    if (fault.points === null) end = 'stopped';
    else score = Math.max(0, score - fault.points);
  }
  return { ...ride, score, faults, end };
}

function step(ride, dt, input) {
  const { track, speed } = ride;
  const { vehicle, steerMax, points, kind } = track;
  const side = Math.sign(input);
  const was = Math.sign(ride.input);
  const pressed = !side ? 0 : side === was ? ride.pressed + dt : (side === -was ? RAMP_SECONDS / 2 : 0) + dt;
  const turn = (steerMax / STEER_SECONDS[kind]) * dt * (input ? 1 : CENTRING);
  const target = clamp(input, -1, 1) * steerMax * Math.min(1, pressed / RAMP_SECONDS);
  const steer = ride.steer + clamp(target - ride.steer, -turn, turn);
  const h = ride.h + (speed * dt * Math.tan(steer)) / vehicle.wheelbase;
  const x = ride.x + Math.cos(ride.h) * speed * dt;
  const y = ride.y + Math.sin(ride.h) * speed * dt;
  const t = ride.t + dt;
  const low = Math.max(0, ride.index - WINDOW);
  const index = nearestBetween(points, low, ride.index + WINDOW, [x, y]);
  const far = Math.max(ride.far, index);
  const farAt = far > ride.far ? t : ride.farAt;
  const contact = wheels(vehicle, { x, y, h });
  const marks = track.edges.filter((e) => e.segs.some((s) => contact.some((w) => segmentDistance(w, s) < vehicle.tyre / 2))).map((e) => e.key);
  const sides = track.road ? contact.map((w) => lateral(track.road.segs, w)).filter((l) => l.out > track.road.limit).map((l) => l.key) : [];
  const touching = [...new Set([...marks, ...sides])];
  const ids = touching.filter((key) => !ride.touching.includes(key)).map((key) => track.edges.find((e) => e.key === key)?.id ?? 'line');
  let held = touching.length ? ride.held + dt : 0;
  if (ride.heldEvery !== null && held >= ride.heldEvery) {
    ids.push('lineHeld');
    held = 0;
  }
  const [px, py] = points[index];
  if (Math.hypot(x - px, y - py) > OUT_METRES[kind]) ids.push(OUT_FAULT[kind]);
  else if (index < far - BACK || t - farAt > STUCK_SECONDS) ids.push(LOST_FAULT[kind]);
  const judged = judge({ ...ride, t, x, y, h, steer, input, pressed, index, far, farAt, touching, held }, ids);
  return judged.end || index < points.length - 1 - FINISH ? judged : { ...judged, end: 'done' };
}

/** The ride `seconds` later with the steering held at `input` (−1 left … 0 straight … +1 right), in steps of at most 1/60 s. Holding one side turns the lock in over 0.6 s; flipping straight to the other side starts it half way, from straight it starts from nothing. */
export function tickRide(ride, seconds, input) {
  let next = ride;
  for (let left = seconds; left > 1e-9 && !next.end; left -= SUB_STEP) next = step(next, Math.min(SUB_STEP, left), input);
  return next;
}

/** Đạt: the exercise finished without đình chỉ and the score at least the rule set's pass mark. */
export const ridePassed = (ride) => ride.end === 'done' && ride.score >= ride.rule.passMark;

/** Kỷ lục of Sa hình mini from the saved `ride` part of `lms:<id>:game`: a score from 0 to 100, else null. */
export const rideBest = (saved) => saved?.best ?? null;

/** The new `ride` part when a finished ride (not đình chỉ) beats the record, else null. */
export function rideRecord(saved, ride) {
  const best = rideBest(saved);
  return ride.end === 'done' && (best === null || ride.score > best) ? { best: ride.score } : null;
}

/** Kết quả's fault list: a fault repeated (same text) is one row with how many times, the points summed and the first time. */
export function rideFaultRows(faults) {
  const rows = new Map();
  for (const fault of faults) {
    const row = rows.get(fault.text);
    if (row) Object.assign(row, { count: row.count + 1, points: row.points + fault.points });
    else rows.set(fault.text, { ...fault, count: 1 });
  }
  return [...rows.values()];
}
