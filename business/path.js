/** Đường đi mẫu: the sample path from course.json as pure functions, for placing the car on the lesson and rehearsal figures. */
import { filletPath, nearestIndex, resample, samplePath, wrapAngle } from './course.js';

const STEP = 0.2;
const ROUTE_SAMPLE = 0.5;
const JOIN = 0.01;

function pieceStart(traj, ref) { return typeof ref === 'string' ? traj[ref][0] : ref; }
function pieceEnd(traj, ref) { return typeof ref === 'string' ? traj[ref].at(-1) : ref; }

/** Poses every 0.2 m along the course's path segments: route stretches (filleted centreline, when the course has a route), straight lines, SVG paths `d`, and precomputed trajectories. */
export function buildPath(course) {
  const { fillet, segments, trajectories } = course.path;
  const route = course.route && resample(filletPath(samplePath(course.route, ROUTE_SAMPLE, false), fillet), STEP);
  const poses = [];
  const marks = [];
  segments.forEach(({ dir, pieces }, seg) => {
    marks.push(poses.length);
    for (const piece of pieces) {
      if (piece.traj) {
        poses.push(...trajectories[piece.traj].map(([x, y, h]) => ({ x, y, h, dir, seg, fixed: true })));
        continue;
      }
      const pts = piece.d ? samplePath(piece.d, STEP) : piece.route
        ? route.slice(nearestIndex(route, pieceEnd(trajectories, piece.route[0])), nearestIndex(route, pieceStart(trajectories, piece.route[1])) + 1)
        : resample(piece.line, STEP);
      const joins = poses.length && Math.hypot(pts[0][0] - poses.at(-1).x, pts[0][1] - poses.at(-1).y) <= JOIN;
      poses.push(...pts.slice(joins ? 1 : 0).map(([x, y]) => ({ x, y, dir, seg })));
    }
  });
  poses.forEach((p, i) => {
    if (p.fixed) return;
    const a = poses[i - 1]?.seg === p.seg ? poses[i - 1] : p;
    const b = poses[i + 1]?.seg === p.seg ? poses[i + 1] : p;
    p.h = Math.atan2(b.y - a.y, b.x - a.x) + (p.dir < 0 ? Math.PI : 0);
  });
  return { poses, marks };
}

/** The pose index of a position: a point `[x, y]` (nearest pose), `{ segment, frac, back }`, or `"end"`. */
export function pathIndex(path, at) {
  if (at === 'end') return path.poses.length - 1;
  if (Array.isArray(at)) return nearestIndex(path.poses.map((p) => [p.x, p.y]), at);
  const from = path.marks[at.segment];
  const to = path.marks[at.segment + 1] ?? path.poses.length;
  return from + Math.round((to - from) * (at.frac ?? 0)) - (at.back ?? 0);
}

/** The pose `f` poses along the path (fractional, interpolated, clamped to the path). */
export function poseAt(path, f) {
  const { poses } = path;
  const k = Math.max(0, Math.min(poses.length - 1, f));
  const i = Math.floor(k);
  const a = poses[i];
  const b = poses[Math.min(poses.length - 1, i + 1)];
  const u = k - i;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, h: a.h + wrapAngle(b.h - a.h) * u };
}
