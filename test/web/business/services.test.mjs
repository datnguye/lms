import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServices } from '../../../src/web/business/services.js';
import { fakeFetch, memoryStorage, realSimModule } from '../../helpers.mjs';

const RULE = { id: 'r', effective: '2025-06-01', questions: 1, minutes: 1, passMark: 1, criticalFails: false, draw: [{ chapter: 1, count: 1 }] };
const services = (table) => createServices({ fetch: fakeFetch(table), storage: memoryStorage(), now: () => 0, random: () => 0 });

test('loadCatalog returns usable modules and refused ones', async () => {
  const catalog = await services({
    'config.json': { data: 'd/', site: 'example.org' }, 'd/index.json': ['ok', 'bad'],
    'd/ok/module.json': { order: 1, chapters: [{ id: 1 }], rules: [RULE] }, 'd/ok/questions.json': [{ id: 1, chapter: 1, options: ['a', 'b'], answer: 1, critical: false, image: null }],
    'd/bad/module.json': { order: 2, chapters: [], rules: [] }, 'd/bad/questions.json': [],
  }).loadCatalog();
  assert.equal(catalog.base, 'd/');
  assert.equal(catalog.ads, null);
  assert.equal(catalog.site, 'example.org');
  assert.deepEqual(catalog.modules.map((m) => m.id), ['ok']);
  assert.deepEqual(catalog.refused.map((m) => m.id), ['bad']);
});

test('loadCatalog turns an unreadable index into one refused entry', async () => {
  const catalog = await services({ 'config.json': { data: 'd' } }).loadCatalog();
  assert.deepEqual(catalog, { base: '', site: null, ads: null, modules: [], refused: [{ id: 'index.json', problems: ['d/index.json: HTTP 404'] }] });
});

test('loadCatalog rethrows what is not a read error', async () => {
  const s = createServices({ fetch: async () => { throw new RangeError('boom'); }, storage: memoryStorage(), now: () => 0, random: () => 0 });
  await assert.rejects(s.loadCatalog(), RangeError);
});

test('services expose progress and image URLs', () => {
  const s = services({});
  assert.equal(typeof s.progress.start, 'function');
  assert.equal(s.consent.choice(), null);
  assert.equal(s.imageUrl('d/', 'm', 'x.webp'), 'd/m/images/x.webp');
});

const SIM = realSimModule();

test('sim shares Luyện theo with the theory exam and falls back to the simulator rule set in force', { skip: !SIM }, () => {
  const s = createServices({ fetch: fakeFetch({}), storage: memoryStorage(), now: () => new Date(2026, 11, 2).getTime(), random: () => 0 });
  assert.equal(s.sim.rule(SIM).id, 'tt12-2025');
  const lone = { ...SIM, rules: [{ ...SIM.rules[0], id: 'other' }] };
  assert.equal(s.sim.rule(lone).id, 'tt12-2025');
  assert.equal(s.sim.gearbox(SIM), 'manual');
});

test('sim plans once per module, gearbox and rule set, and runs, poses, guides and measures through the course', { skip: !SIM }, () => {
  const s = services({});
  const plan = s.sim.plan(SIM, 'automatic', 'tt108-2026');
  assert.equal(s.sim.plan(SIM, 'automatic', 'tt108-2026'), plan);
  assert.notEqual(s.sim.plan(SIM, 'manual', 'tt108-2026'), plan);
  const run = s.sim.start(plan);
  assert.equal(s.sim.advance(plan, run, 0.05).events[0].type, 'step');
  const pose = s.sim.poseAt(plan, 10);
  assert.deepEqual(s.sim.corners(SIM, pose).front.map(Math.round), [Math.round(pose.x + 2.2), 118]);
  assert.ok(s.sim.gaps(SIM, pose).right > 0);
  assert.deepEqual(s.sim.gaps(SIM, pose), s.sim.gaps(SIM, pose));
  assert.equal(s.sim.height(SIM, 65, 118), 1.5);
  assert.equal(s.sim.light(SIM, 12), 'green');
  assert.equal(s.sim.guide(SIM, 'tt108-2026', 5).limit, '20 giây');
  assert.deepEqual(s.sim.turns(SIM, 0), { deg: 0, text: 'Thẳng' });
  assert.equal(s.sim.samplePath('M0 0 H1', 1).length, 2);
  assert.deepEqual(s.sim.roads(SIM).map((r) => r.pts.length === r.ext.length), [true, true]);
  assert.ok(s.sim.roads(SIM, 0.5)[0].pts.length > s.sim.roads(SIM)[0].pts.length * 1.9);
  assert.ok(Math.abs(s.sim.side(SIM, 40, 118)) < 0.01);
  assert.ok(Math.abs(s.sim.stopGap(SIM, { x: 30, y: 118, h: 0 }) - 5.8) < 0.01);
  assert.equal(s.sim.wheelPaths(SIM, pose, 0, false).length, 4);
  const voice = s.sim.voice('d/', SIM);
  assert.deepEqual(voice[0], { id: 'welcome', text: voice[0].text, url: 'd/b/voice/welcome.mp3' });
  assert.equal(voice.length, 18);
});
