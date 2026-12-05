import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRepository } from '../../../src/web/data/repository.js';
import { LoadError } from '../../../src/web/data/load-error.js';
import { fakeFetch } from '../../helpers.mjs';

const DATA = 'https://data.example/lms';
const table = (extra = {}) => ({ 'config.json': { data: DATA }, [`${DATA}/index.json`]: ['a', 'b', 'c'], [`${DATA}/a/module.json`]: { order: 1 }, [`${DATA}/a/questions.json`]: [], [`${DATA}/b/module.json`]: '{broken', [`${DATA}/b/questions.json`]: [], ...extra });

test('load reads config, index and every module, keeping per-module failures', async () => {
  const { base, ads, entries } = await createRepository(fakeFetch(table())).load();
  assert.equal(base, `${DATA}/`);
  assert.equal(ads, null);
  assert.deepEqual(entries[0], { id: 'a', module: { order: 1 }, questions: [], course: null });
  assert.equal(entries[1].id, 'b');
  assert.match(entries[1].error, /JSON/);
  assert.deepEqual(entries[2], { id: 'c', error: `${DATA}/c/module.json: HTTP 404` });
});

test('a module naming a bank reads that module\'s questions', async () => {
  const bank = [{ id: 1 }];
  const fetch = fakeFetch(table({ [`${DATA}/c/module.json`]: { order: 3, bank: 'a' }, [`${DATA}/a/questions.json`]: bank }));
  const read = [];
  const { entries } = await createRepository((url) => { read.push(url); return fetch(url); }).load();
  assert.deepEqual(entries[2], { id: 'c', module: { order: 3, bank: 'a' }, questions: bank, course: null });
  assert.equal(read.filter((url) => url === `${DATA}/a/questions.json`).length, 1, 'a shared bank is fetched once per load');
});

test('load reads the licence classes, or why they cannot be read', async () => {
  const classes = { groups: [], classes: [] };
  assert.deepEqual((await createRepository(fakeFetch(table({ [`${DATA}/classes.json`]: classes }))).load()).classes, classes);
  assert.deepEqual((await createRepository(fakeFetch(table())).load()).classes, { error: `${DATA}/classes.json: HTTP 404` });
});

test('the news server comes from config.json, null when absent, and is read as JSON', async () => {
  assert.equal((await createRepository(fakeFetch(table())).load()).news, null);
  const repository = createRepository(fakeFetch(table({ 'config.json': { data: DATA, news: 'https://news.example/' }, 'https://news.example/': { items: [] } })));
  assert.equal((await repository.load()).news, 'https://news.example/');
  assert.deepEqual(await repository.news('https://news.example/'), { items: [] });
});

for (const [key, value] of [['site', 'example.org'], ['feedback', 'https://form.example/?m={module}'], ['donate', { qr: 'assets/donate-qr.png', link: null }]]) {
  test(`${key} comes from config.json, null when absent`, async () => {
    assert.deepEqual((await createRepository(fakeFetch(table({ 'config.json': { data: DATA, [key]: value } }))).load())[key], value);
    assert.equal((await createRepository(fakeFetch(table())).load())[key], null);
  });
}

test('ads come from config.json when set', async () => {
  const ads = { client: 'ca-pub-1', slots: { catalog: '1' } };
  assert.deepEqual((await createRepository(fakeFetch(table({ 'config.json': { data: DATA, ads } }))).load()).ads, ads);
});

test('a base that already ends with a slash is kept', async () => {
  const { base } = await createRepository(fakeFetch(table({ 'config.json': { data: `${DATA}/` } }))).load();
  assert.equal(base, `${DATA}/`);
});

test('a missing config fails the whole load with a LoadError', async () => {
  await assert.rejects(createRepository(fakeFetch({ 'config.json': 500 })).load(), LoadError);
});

test('an unexpected error is not swallowed', async () => {
  const fetch = async (url) => (url === 'config.json' ? { ok: true, json: async () => ({ data: DATA }) } : url.endsWith('index.json') ? { ok: true, json: async () => ['a'] } : { ok: true, json: async () => { throw new RangeError('boom'); } });
  await assert.rejects(createRepository(fetch).load(), RangeError);
});

test('a module with a simulator also loads its course, and a missing course refuses the module', async () => {
  const sim = { order: 1, simulator: { course: 'course.json' } };
  const { entries } = await createRepository(fakeFetch(table({ [`${DATA}/a/module.json`]: sim, [`${DATA}/a/course.json`]: { type: 2 }, [`${DATA}/b/module.json`]: sim }))).load();
  assert.deepEqual(entries[0].course, { type: 2 });
  assert.deepEqual(entries[1], { id: 'b', error: `${DATA}/b/course.json: HTTP 404` });
});

test('imageUrl, voiceUrl and isReadError', () => {
  const repository = createRepository(fakeFetch({}));
  assert.equal(repository.imageUrl(`${DATA}/`, 'b', 'a b.webp'), `${DATA}/b/images/a%20b.webp`);
  assert.equal(repository.voiceUrl(`${DATA}/`, 'b', 'next-2'), `${DATA}/b/voice/next-2.mp3`);
  assert.ok(repository.isReadError(new LoadError('x')) && repository.isReadError(new TypeError('x')) && !repository.isReadError(new RangeError('x')));
});
