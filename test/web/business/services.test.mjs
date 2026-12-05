import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_CLASSES } from '../../../src/web/business/classes.js';
import { createServices } from '../../../src/web/business/services.js';
import { fakeFetch, fixtureSimModule, memoryStorage } from '../../helpers.mjs';

const RULE = { id: 'r', effective: '2025-06-01', questions: 1, minutes: 1, passMark: 1, criticalFails: false, draw: [{ chapter: 1, count: 1 }] };
const services = (table) => createServices({ fetch: fakeFetch(table), storage: memoryStorage(), now: () => 0, random: () => 0 });

test('loadCatalog returns usable modules and refused ones', async () => {
  const catalog = await services({
    'config.json': { data: 'd/', site: 'example.org', feedback: 'f', donate: 'q.png' }, 'd/index.json': ['ok', 'bad'], 'd/classes.json': NO_CLASSES,
    'd/ok/module.json': { order: 1, chapters: [{ id: 1 }], rules: [RULE] }, 'd/ok/questions.json': [{ id: 1, chapter: 1, options: ['a', 'b'], answer: 1, critical: false, image: null }],
    'd/bad/module.json': { order: 2, chapters: [], rules: [] }, 'd/bad/questions.json': [],
  }).loadCatalog();
  assert.equal(catalog.base, 'd/');
  assert.equal(catalog.ads, null);
  assert.equal(catalog.site, 'example.org');
  assert.deepEqual([catalog.feedback, catalog.donate], ['f', 'q.png']);
  assert.deepEqual(catalog.modules.map((m) => m.id), ['ok']);
  assert.deepEqual(catalog.refused.map((m) => m.id), ['bad']);
});

test('loadCatalog turns an unreadable index into one refused entry', async () => {
  const catalog = await services({ 'config.json': { data: 'd' } }).loadCatalog();
  assert.deepEqual(catalog, { base: '', site: null, ads: null, news: null, feedback: null, donate: null, modules: [], classes: NO_CLASSES, refused: [{ id: 'index.json', problems: ['d/index.json: HTTP 404'] }] });
});

test('loadCatalog rethrows what is not a read error', async () => {
  const s = createServices({ fetch: async () => { throw new RangeError('boom'); }, storage: memoryStorage(), now: () => 0, random: () => 0 });
  await assert.rejects(s.loadCatalog(), RangeError);
});

test('loadNews groups what the news server sends, null when it cannot be read, and rethrows the rest', async () => {
  const s = createServices({ fetch: fakeFetch({ 'n/ok': { sources: [{ id: 'a', name: 'A', ok: true }], latest: false, items: [{ source: 'a', title: 'Tin', link: 'https://x.example/', image: null, summary: '', published: 0 }] } }), storage: memoryStorage(), now: () => 0, random: () => 0 });
  assert.deepEqual((await s.loadNews('n/ok')).names, ['A']);
  assert.equal(await s.loadNews('n/missing'), null);
  const broken = createServices({ fetch: async () => { throw new RangeError('boom'); }, storage: memoryStorage(), now: () => 0, random: () => 0 });
  await assert.rejects(broken.loadNews('n/ok'), RangeError);
});

test('backup gathers the progress kept here and restore merges a file back, refusing what is not a backup', () => {
  const attempt = { rule: 'r', startedAt: 1, at: 2, correct: 1, total: 1, passed: true };
  const here = memoryStorage({ 'lms:b:history': JSON.stringify([attempt]), 'lms:consent': '"none"' });
  const s = createServices({ fetch: fakeFetch({}), storage: here, now: () => 99, random: () => 0 });
  const file = s.backup();
  assert.deepEqual([file.at, Object.keys(file.data)], [99, ['lms:b:history']]);
  const there = createServices({ fetch: fakeFetch({}), storage: memoryStorage({ 'lms:b:drill': '[]' }), now: () => 0, random: () => 0 });
  assert.deepEqual(there.restore(JSON.stringify(file)), { attempts: 1, drills: 0, games: 0 });
  assert.deepEqual(there.backup().data['lms:b:history'], [attempt]);
  assert.equal(there.restore('{}'), null);
});

test('restore says when the browser store is full, and rethrows any other storage error', () => {
  const file = JSON.stringify({ kind: 'on-thi-bang-lai', version: 1, at: 0, data: { 'lms:pins': ['b'] } });
  const failing = (error) => createServices({ fetch: fakeFetch({}), storage: { ...memoryStorage(), length: 0, setItem() { throw error; } }, now: () => 0, random: () => 0 });
  assert.equal(failing(Object.assign(new Error('full'), { name: 'QuotaExceededError' })).restore(file), 'full');
  assert.throws(() => failing(new TypeError('denied')).restore(file), TypeError);
});

test('services expose progress and image URLs', () => {
  const s = services({});
  assert.equal(typeof s.progress.start, 'function');
  assert.equal(s.consent.choice(), null);
  assert.equal(s.imageUrl('d/', 'm', 'x.webp'), 'd/m/images/x.webp');
});

const SIM = fixtureSimModule();

test('sim shares Luyện theo with the theory exam and falls back to the simulator rule set in force', () => {
  const s = createServices({ fetch: fakeFetch({}), storage: memoryStorage(), now: () => new Date(2026, 11, 2).getTime(), random: () => 0 });
  assert.equal(s.sim.rule(SIM).id, 'tt12-2025');
  const lone = { ...SIM, rules: [{ ...SIM.rules[0], id: 'other' }] };
  assert.equal(s.sim.rule(lone).id, 'tt12-2025');
  assert.equal(s.sim.gearbox(SIM), 'manual');
});

test('sim gives lessons, rehearsal questions and poses for the chosen gearbox and rule set, and the roads and voice', () => {
  const s = services({});
  assert.equal(s.sim.lesson(SIM, 1).steps.length, 4);
  assert.equal(s.sim.rehearsal(SIM, 0).length, 12);
  s.sim.gearbox(SIM, 'automatic');
  assert.equal(s.sim.lesson(SIM, 1).steps.length, 3);
  assert.equal(s.sim.rehearsal(SIM, 1)[0].options[0].text, 'Nhả phanh');
  assert.equal(s.sim.rehearse(SIM, 0).draws.length, 11);
  assert.equal(s.sim.rehearse(SIM, 1, { draws: [2] }).draws[0], 3);
  assert.equal(s.sim.at(SIM, 'end'), s.sim.at(SIM, [12, 112]));
  const pose = s.sim.pose(SIM, s.sim.at(SIM, [22, 118]));
  assert.ok(Math.abs(pose.x - 22) < 0.3 && Math.abs(pose.y - 118) < 0.01);
  assert.deepEqual(s.sim.roads(SIM).map((r) => r.pts.length === r.ext.length), [true, true]);
  assert.ok(s.sim.roads(SIM, 0.5)[0].pts.length > s.sim.roads(SIM)[0].pts.length * 1.9);
  const voice = s.sim.voice('d/', SIM);
  assert.deepEqual(voice[0], { id: 'welcome', text: voice[0].text, url: 'd/fx/voice/welcome.mp3' });
  assert.equal(voice.length, 18);
});
