/** The auto-driven exam (Xem thi sa hình tự động) from course.json, as pure functions: path, steps, poses, one tick of the run, the guide card. */
import { corners, crossedLine, filletPath, lightPhase, nearestIndex, resample, samplePath, wrapAngle } from './course.js';

const STEP = 0.2;
const ROUTE_SAMPLE = 0.5;
const STOP_DECEL = 1.2;
const ACCEL = 1.5;
const BRAKE = 3;
const STEER_RATE = 0.64;
const VOICE_GRACE = 8;
const FLOOR_SPEED = 0.05;

function pieceStart(traj, ref) { return typeof ref === 'string' ? traj[ref][0] : ref; }
function pieceEnd(traj, ref) { return typeof ref === 'string' ? traj[ref].at(-1) : ref; }

/** Poses every 0.2 m along the course's autopilot segments: route stretches (filleted centreline), straight lines, and precomputed trajectories. */
export function buildPath(course) {
  const { fillet, segments, trajectories } = course.autopilot;
  const route = resample(filletPath(samplePath(course.route, ROUTE_SAMPLE, false), fillet), STEP);
  const poses = [];
  const marks = [];
  segments.forEach(({ dir, pieces }, seg) => {
    marks.push(poses.length);
    for (const piece of pieces) {
      if (piece.traj) {
        poses.push(...trajectories[piece.traj].map(([x, y, h, steer]) => ({ x, y, h, steer, dir, seg, fixed: true })));
        continue;
      }
      const pts = piece.route
        ? route.slice(nearestIndex(route, pieceEnd(trajectories, piece.route[0])), nearestIndex(route, pieceStart(trajectories, piece.route[1])) + 1)
        : resample(piece.line, STEP);
      poses.push(...pts.slice(poses.length ? 1 : 0).map(([x, y]) => ({ x, y, dir, seg })));
    }
  });
  poses.forEach((p, i) => {
    if (p.fixed) return;
    const a = poses[i - 1]?.seg === p.seg ? poses[i - 1] : p;
    const b = poses[i + 1]?.seg === p.seg ? poses[i + 1] : p;
    p.h = Math.atan2(b.y - a.y, b.x - a.x) + (p.dir < 0 ? Math.PI : 0);
  });
  const { wheelbase, steerMax } = course.car;
  poses.forEach((p, i) => {
    if (p.fixed) return;
    if (!i || i === poses.length - 1) {
      p.steer = 0;
      return;
    }
    const ds = Math.max(0.05, Math.hypot(poses[i + 1].x - poses[i - 1].x, poses[i + 1].y - poses[i - 1].y));
    const turn = wrapAngle(poses[i + 1].h - poses[i - 1].h);
    p.steer = Math.max(-steerMax, Math.min(steerMax, Math.atan((wheelbase * turn) / (ds * p.dir))));
  });
  return { poses, marks };
}

/** Fill `{tol}` (the default stop tolerance, or `{tol:<exercise id>}`) in cm and `{speed}` in km/h from a simulator rule set. */
export function fillRule(text, rule) {
  return text
    .replace(/\{tol(?::(\w+))?\}/g, (_, id) => String((rule.stopTolerance[id] ?? rule.stopTolerance.default) / 10))
    .replace(/\{speed\}/g, String(rule.speedLimit));
}

function stepTarget(path, to) {
  if (to === 'end') return path.poses.length - 1;
  if (Array.isArray(to)) return nearestIndex(path.poses.map((p) => [p.x, p.y]), to);
  const { marks } = path;
  const from = marks[to.segment];
  return from + Math.round((marks[to.segment + 1] - from) * (to.frac ?? 0)) - (to.back ?? 0);
}

/** The run for one gearbox under one rule set: the path and the resolved steps (`to` as a path index, texts filled, automatic overrides applied). */
export function buildPlan(course, gearbox, rule) {
  const path = buildPath(course);
  const steps = course.autopilot.steps
    .filter((step) => !step.gearbox || step.gearbox === gearbox)
    .map(({ automatic, gearbox: only, ...step }) => {
      const resolved = gearbox === 'automatic' ? { ...step, ...automatic } : step;
      return { ...resolved, text: fillRule(resolved.text, rule), ...(resolved.to === undefined ? {} : { to: stepTarget(path, resolved.to) }) };
    });
  return { course, gearbox, path, steps };
}

/** The pose `f` poses along the path (fractional, interpolated). */
export function poseAt(path, f) {
  const { poses } = path;
  const i = Math.floor(f);
  const a = poses[i];
  const b = poses[Math.min(poses.length - 1, i + 1)];
  const u = f - i;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, h: a.h + wrapAngle(b.h - a.h) * u, dir: a.dir, steer: a.steer };
}

/** A run at its first step: parked at the start of the path, engine off, hand brake on. */
export function startRun(plan) {
  const first = poseAt(plan.path, 0);
  return {
    step: 0, begun: -1, stepT: 0, t: 0, idx: 0, v: 0, steer: 0, at: 0, announced: [], done: false,
    pose: first, kmh: 0, front: corners(plan.course.car, first).axle, gear: plan.gearbox === 'automatic' ? 'P' : 'N',
    rpm: 0, clutch: 0, pedalGas: 0, pedalBrake: 0, belt: false, engine: false, handbrake: true, left: false, right: false, hazard: false, hazardOn: false,
  };
}

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
const centre = ([x1, y1, x2, y2]) => [(x1 + x2) / 2, (y1 + y2) / 2];
const exerciseOf = (course, no) => course.exercises.find((e) => e.no === no);

function nextStep(run, stop) {
  return { ...run, step: run.step + 1, stepT: 0, v: stop ? 0 : run.v };
}

function drive(plan, run, step, dt, events) {
  const { course, gearbox } = plan;
  const remain = (step.to - run.idx) * STEP;
  const target = step.stop ? Math.min(step.speed, Math.sqrt(Math.max(0, 2 * STOP_DECEL * remain)) + FLOOR_SPEED) : step.speed;
  const v = run.v + Math.max(-BRAKE * dt, Math.min(ACCEL * dt, target - run.v));
  const idx = Math.min(step.to, run.idx + (v * dt) / STEP);
  const pose = poseAt(plan.path, idx);
  const front = corners(course.car, pose).axle;
  let next = {
    ...run, v, idx, pose, front,
    kmh: Math.round(v * 36) / 10,
    steer: run.steer + clamp(pose.steer - run.steer, STEER_RATE * dt),
    pedalGas: v < target - 0.2 ? 0.35 : 0,
    pedalBrake: step.stop && remain < 3 ? 0.5 : 0,
    rpm: Math.round(800 + v * 3.6 * course.car.ratios[run.gear] * 0.6),
    ...(gearbox === 'manual' ? { clutch: run.stepT < (step.set?.clutchPulse ?? 0) || (v < 0.9 && step.stop && remain < 2) ? 1 : v < 1.5 ? 0.4 : 0 } : {}),
  };
  const coming = exerciseOf(course, course.order[run.at + 1]);
  if (coming) {
    const [x, y] = coming.lines.start ? front : [pose.x, pose.y];
    const [tx, ty] = coming.lines.start ? centre(coming.lines.start) : coming.entry;
    const away = Math.hypot(x - tx, y - ty);
    if (!next.announced.includes(coming.no) && away < course.autopilot.announce) {
      next.announced = [...next.announced, coming.no];
      events.push({ type: 'announce', no: coming.no });
    }
    if (coming.lines.start ? crossedLine(run.front, front, coming.lines.start) : away < course.autopilot.reach) {
      next.at += 1;
      events.push({ type: 'enter', no: coming.no, yellow: Boolean(coming.yellow) });
    }
  }
  if (idx >= step.to - 0.01) next = nextStep(next, step.stop);
  return next;
}

/**
 * One tick of `dt` seconds. Returns the new run and its events: `step` (a step begins: show its text, play its `sound`/`say`),
 * `announce` (16 m before an exercise's start line: read *Bài thi tiếp theo…*, switch the guide card), `enter` (front axle crossed the start line), `done`.
 * An act step waits `wait` seconds, for the siren (`sirenOn`) and for the voice (`voiceBusy`, at most 8 s more), or for the green light. A step begins once, even over 0 s ticks.
 * While a step sets `clutchPulse`, the clutch is held down that many seconds from its start (a gear change).
 */
export function advance(plan, run, dt, { voiceBusy = false, sirenOn = false } = {}) {
  const step = plan.steps[run.step];
  if (!step) return { run, events: [] };
  const events = [];
  let next = { ...run, t: run.t + dt, stepT: run.stepT + dt };
  if (run.begun !== run.step) {
    next = { ...next, ...step.set, begun: run.step };
    events.push({ type: 'step', index: run.step, step });
  }
  if (step.to === undefined) {
    const green = step.green && lightPhase(plan.course, next.t) === 'green';
    const waited = !step.green && !sirenOn && next.stepT >= step.wait && (!voiceBusy || next.stepT > step.wait + VOICE_GRACE);
    next = { ...next, v: 0, kmh: 0 };
    if (green || waited) next = { ...nextStep(next, true), pedalGas: 0 };
  } else next = drive(plan, next, step, dt, events);
  if (next.step >= plan.steps.length) {
    next.done = true;
    events.push({ type: 'done' });
  }
  return { run: next, events };
}

/** Steering wheel rotation in degrees for a road-wheel angle (radians). */
export function wheelDeg(car, steer) {
  return (steer / car.steerMax) * car.wheelTurns * 360;
}

const QUARTERS = ['', '¼', '½', '¾'];

/** Steering wheel turns to the nearest quarter: *Thẳng*, *Trái ½ vòng*, *Phải 1¼ vòng*. */
export function turnsText(car, steer) {
  const quarters = Math.round((Math.abs(steer) / car.steerMax) * car.wheelTurns * 4);
  if (!quarters) return 'Thẳng';
  const whole = Math.floor(quarters / 4);
  return `${steer < 0 ? 'Trái' : 'Phải'} ${whole || ''}${QUARTERS[quarters % 4]} vòng`;
}

/** *20 giây*, *2 phút*. */
export function limitText(seconds) {
  return seconds % 60 ? `${seconds} giây` : `${seconds / 60} phút`;
}

/** The guide card of exercise `no` under a simulator rule set: name, time limit, the course's three how-to lines with the rule's numbers, the first three faults. */
export function guideCard(course, rule, no) {
  const exercise = rule.exercises.find((e) => e.no === no);
  const fill = (text) => fillRule(text.replace(/\{tol\}/g, `{tol:${exercise.id}}`), rule);
  return {
    no,
    name: exercise.name,
    limit: exercise.limitSeconds ? limitText(exercise.limitSeconds) : null,
    steps: exerciseOf(course, no).guide.map(fill),
    faults: exercise.faults.slice(0, 3),
  };
}
