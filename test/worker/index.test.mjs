import assert from 'node:assert/strict';
import { test } from 'node:test';
import handler, { createHandler, readHead } from '../../worker/index.js';
import SETTINGS from '../../worker/sources.js';
import { CSGT_LIST, ENCLOSURE } from '../fixtures/feeds/samples.mjs';

const CONFIG = {
  origins: ['https://site.example'],
  keywords: ['bằng lái', 'sát hạch'],
  sources: [{ id: 'a', name: 'Báo A', kind: 'rss', urls: ['https://a.example/rss'], filter: true }, { id: 'b', name: 'Báo B', kind: 'csgt-list', urls: ['https://b.example/1', 'https://b.example/2'], filter: false }],
};
const NOW = Date.parse('2026-11-22T12:00:00+07:00');
const ask = (origin = 'https://site.example', method = 'GET') => new Request('https://news.example/', { method, headers: origin ? { Origin: origin } : {} });

function setup(reply, cache = null) {
  const clock = { t: NOW };
  const calls = [];
  const fetch = async (url, init) => { calls.push(url); return reply(url, init); };
  return { clock, calls, handle: createHandler({ fetch, now: () => clock.t, config: CONFIG, timeout: 50, cache }) };
}
const serve = (url) => new Response(url.startsWith('https://a') ? ENCLOSURE : CSGT_LIST, { status: 200 });
const hang = (url, init) => new Promise((_, reject) => {
  const alive = setTimeout(() => {}, 1000);
  init.signal.addEventListener('abort', () => { clearTimeout(alive); reject(init.signal.reason); });
});

test('sources are read, filtered where configured, merged newest first, and the allowed origin is echoed', async () => {
  const { handle, calls } = setup(serve);
  const response = await handle(ask());
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://site.example');
  assert.equal(response.headers.get('Vary'), 'Origin');
  const body = await response.json();
  assert.deepEqual(body.sources, [{ id: 'a', name: 'Báo A', ok: true }, { id: 'b', name: 'Báo B', ok: true }]);
  assert.equal(body.latest, false);
  assert.deepEqual(body.items.map((i) => [i.source, i.title]), [['b', 'Phát hiện gian lận khi thi']], 'the same link from two pages once; nothing from a filtered source without a keyword in range');
  assert.deepEqual(calls, ['https://a.example/rss', 'https://b.example/1', 'https://b.example/2']);
});

test('a slow, failing or unreachable source is marked and skipped', async () => {
  const { handle } = setup((url, init) => (url.startsWith('https://a') ? hang(url, init) : url.endsWith('1') ? new Response('', { status: 500 }) : Promise.reject(new TypeError('offline'))));
  const body = await (await handle(ask())).json();
  assert.deepEqual([body.sources.map((s) => s.ok), body.items], [[false, false], []]);
});

test('a bug is not mistaken for a source being down', async () => {
  const { handle } = setup(() => { throw new SyntaxError('bug'); });
  await assert.rejects(handle(ask()), SyntaxError);
});

test('concurrent requests share one read, and the built answer is shared through the cache', async () => {
  const { handle, calls } = setup(serve);
  await Promise.all([handle(ask()), handle(ask())]);
  assert.equal(calls.length, 3);
  const store = new Map();
  const cache = { match: async (key) => store.get(key)?.clone(), put: async (key, response) => { store.set(key, response); } };
  const shared = setup(serve, cache);
  const first = await (await shared.handle(ask())).text();
  const other = setup(() => { throw new SyntaxError('not read again'); }, cache);
  assert.equal(await (await other.handle(ask())).text(), first);
  assert.match(store.get('https://news.cache/body').headers.get('Cache-Control'), /max-age=600/);
});

test('each source is read again only after ten minutes', async () => {
  const { handle, calls, clock } = setup(serve);
  await handle(ask());
  clock.t += 9 * 60 * 1000;
  await handle(ask());
  assert.equal(calls.length, 3);
  clock.t += 2 * 60 * 1000;
  await handle(ask());
  assert.equal(calls.length, 6);
});

for (const [name, request, status] of [['an unknown origin', ask('https://evil.example'), 403], ['no origin', ask(''), 403], ['a POST', ask('https://site.example', 'POST'), 405]]) {
  test(`${name} is refused`, async () => {
    const { handle, calls } = setup(serve);
    assert.equal((await handle(request)).status, status);
    assert.equal(calls.length, 0);
  });
}

test('only the first bytes of a long feed are read', async () => {
  const chunks = ['a'.repeat(6), 'b'.repeat(6), 'c'.repeat(6)];
  const body = new ReadableStream({ pull(controller) { const next = chunks.shift(); if (next) controller.enqueue(new TextEncoder().encode(next)); else controller.close(); } });
  assert.equal(await readHead(new Response(body), 10), 'aaaaaabbbbbb');
  assert.equal(await readHead(new Response('ngắn'), 100), 'ngắn');
});

test('the shipped handler and configuration: the site, https sources, Cục CSGT unfiltered', async () => {
  assert.ok(SETTINGS.origins.includes('https://thibanglai.datnguye.me'));
  assert.ok(SETTINGS.sources.every((s) => s.urls.every((url) => url.startsWith('https://')) && ['rss', 'csgt-list'].includes(s.kind)));
  assert.equal(SETTINGS.sources.find((s) => s.kind === 'csgt-list').filter, false);
  assert.equal((await handler.fetch(ask('https://evil.example'))).status, 403);
});
