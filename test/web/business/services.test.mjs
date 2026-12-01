import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServices } from '../../../src/web/business/services.js';
import { fakeFetch, memoryStorage } from '../../helpers.mjs';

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
