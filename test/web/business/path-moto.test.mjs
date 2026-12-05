import assert from 'node:assert/strict';
import { test } from 'node:test';
import { samplePath, wrapAngle } from '../../../src/web/business/course.js';
import { buildPath, pathIndex, poseAt } from '../../../src/web/business/path.js';
import { crossedLine, inRect } from '../../car-geometry.mjs';
import { dataIds, readData } from '../../helpers.mjs';

const courses = dataIds.flatMap((id) => {
  const { simulator } = readData(id, 'module.json');
  const course = simulator?.course && readData(id, simulator.course);
  return course?.kind === 'motorbike' ? [{ id, rules: simulator.rules, course }] : [];
});
const view = ([x, y, w, h]) => [x, y, x + w, y + h];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const edges = (d) => {
  const pts = samplePath(d, 1);
  return pts.slice(1).map((b, i) => [...pts[i], ...b]);
};

test('real data has the motorbike courses', { skip: !dataIds.length }, () => assert.ok(courses.length));

for (const { id, rules, course } of courses) {
  const path = buildPath(course);
  const exercises = [...course.exercises].sort((a, b) => a.no - b.no);
  const at = (position) => {
    const { x, y } = poseAt(path, pathIndex(path, position));
    return [x, y];
  };

  test(`${id}: the sample path crosses one line, the start line, exactly once and never a bar`, () => {
    const crossings = (d) => {
      const lines = edges(d);
      return path.poses.slice(1).filter((p, i) => p.seg === path.poses[i].seg && lines.some((e) => crossedLine([path.poses[i].x, path.poses[i].y], [p.x, p.y], e))).length;
    };
    const counts = course.marks.filter((m) => m.kind === 'line').map((m) => crossings(m.d));
    assert.deepEqual(counts.filter(Boolean), [1], counts.join(', '));
    for (const bar of course.marks.filter((m) => m.kind === 'bar')) assert.equal(crossings(bar.d), 0, bar.d);
  });

  test(`${id}: the heading never snaps, under 0.3 rad between poses of a segment`, () => {
    path.poses.slice(1).forEach((p, i) => {
      const q = path.poses[i];
      if (p.seg === q.seg) assert.ok(Math.abs(wrapAngle(p.h - q.h)) < 0.3, `${p.seg}: ${p.x}, ${p.y}`);
    });
  });

  test(`${id}: one segment per exercise, starting and ending inside its view`, () => {
    assert.equal(course.path.segments.length, exercises.length);
    exercises.forEach((e, seg) => {
      const poses = path.poses.filter((p) => p.seg === seg);
      for (const p of [poses[0], poses.at(-1)]) assert.ok(inRect([p.x, p.y], view(e.view)), `${e.no}: ${p.x}, ${p.y}`);
    });
  });

  for (const rule of rules) {
    test(`${id} ${rule.id}: lesson steps never go backwards along the path`, () => {
      for (const e of exercises) {
        const order = e.lesson.steps.filter((s) => !s.rule || s.rule === rule.id).map((s) => pathIndex(path, s.at));
        order.slice(1).forEach((k, i) => assert.ok(k >= order[i], `exercise ${e.no}: ${order.join(', ')}`));
      }
    });
  }

  test(`${id}: every step puts the bike under 1 m from its mark, inside the view`, () => {
    for (const e of exercises) {
      for (const s of e.lesson.steps) {
        const bike = at(s.at);
        assert.ok(dist(bike, s.mark) < 1, `${e.no} ${s.text}: ${bike}`);
        assert.ok(inRect(bike, view(e.view)), `${e.no} ${s.text}: ${bike}`);
      }
    }
  });

  test(`${id}: every rehearsal question puts the bike inside its exercise view`, () => {
    for (const q of course.rehearsal) assert.ok(inRect(at(q.at), view(exercises.find((e) => e.no === q.no).view)), q.scene);
  });
}
