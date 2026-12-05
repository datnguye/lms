import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { fillServiceWorker } from '../../src/site/pages.js';

const SOURCE = fs.readFileSync(path.join(import.meta.dirname, '../../src/web/sw.js'), 'utf8');
const SITE = 'https://site.test';
const DATA = 'https://data.test';

/** sw.js run in a sandbox with an in-memory Cache Storage and a scripted network; `online` decides whether fetch answers. */
function worker({ version = 'v2', files = ['assets/style.css'], stores = {}, putError = null, fill = true } = {}) {
  const handlers = {};
  const net = { online: true, calls: [], modes: [] };
  const storage = new Map(Object.entries(stores).map(([name, entries]) => [name, new Map(entries)]));
  const store = (name) => {
    if (!storage.has(name)) storage.set(name, new Map());
    const map = storage.get(name);
    return { put: async (request, response) => { if (putError) throw putError; map.set(request.url, response); }, addAll: async (urls) => { for (const url of urls) map.set(new URL(url, `${SITE}/`).href, { ok: true, body: url }); } };
  };
  const caches = {
    open: async (name) => store(name),
    keys: async () => [...storage.keys()],
    delete: async (name) => storage.delete(name),
    match: async (request, options) => {
      const url = new URL(request.url ?? request, `${SITE}/`).href;
      const key = options?.ignoreSearch ? url.split('?')[0] : url;
      for (const map of storage.values()) if (map.has(key)) return map.get(key);
      return undefined;
    },
  };
  const fetch = async (request, init) => {
    net.calls.push(request.url);
    net.modes.push(init?.cache);
    if (!net.online) throw new TypeError('Failed to fetch');
    return { ok: !/missing|busy/.test(request.url), body: `net:${request.url}`, clone() { return this; } };
  };
  const self = { location: new URL(SITE), addEventListener: (type, handler) => { handlers[type] = handler; } };
  vm.runInNewContext(fill ? fillServiceWorker(SOURCE, { version, files, data: `${DATA}/user/data/main/` }) : SOURCE, { self, caches, fetch, URL, TypeError });
  const run = (type, event) => new Promise((resolve) => handlers[type]({ ...event, waitUntil: resolve }));
  const ask = (url, method = 'GET', mode = 'cors') => new Promise((resolve) => {
    let answered = false;
    if (!handlers.fetch) { resolve(null); return; }
    handlers.fetch({ request: { url, method, mode }, respondWith: (promise) => { answered = true; resolve(promise); } });
    if (!answered) resolve(null);
  });
  return { storage, net, run, ask, handlers };
}

test('install keeps the app files and the root under the release version; activate drops older versions', async () => {
  const sw = worker({ stores: { 'lms-v1': [[`${SITE}/old.js`, { ok: true }]] } });
  await sw.run('install', {});
  assert.deepEqual([...sw.storage.get('lms-v2').keys()], [`${SITE}/`, `${SITE}/assets/style.css`]);
  await sw.run('activate', {});
  assert.deepEqual([...sw.storage.keys()], ['lms-v2']);
});

test('pages, code and data JSON come from the network first and are kept; offline they come from the store', async () => {
  const sw = worker();
  for (const url of [`${SITE}/presentation/app.js`, `${DATA}/user/data/main/b/questions.json`]) {
    assert.equal((await sw.ask(url)).body, `net:${url}`);
    sw.net.online = false;
    assert.equal((await sw.ask(`${url}?v=2`)).body, `net:${url}`, 'offline: the kept copy, whatever the query');
    sw.net.online = true;
  }
});

test('code and data JSON skip the HTTP cache so every file is the same release; a page navigation is fetched as it is', async () => {
  const sw = worker();
  for (const url of [`${SITE}/presentation/app.js`, `${DATA}/user/data/main/b/questions.json`]) await sw.ask(url);
  await sw.ask(`${SITE}/`, 'GET', 'navigate');
  assert.deepEqual(sw.net.modes, ['no-cache', 'no-cache', undefined]);
});

test('offline with nothing kept the request fails as the network did; a failed answer is not kept', async () => {
  const sw = worker();
  sw.net.online = false;
  await assert.rejects(sw.ask(`${SITE}/never-seen.json`), TypeError);
  sw.net.online = true;
  assert.equal((await sw.ask(`${SITE}/missing.json`)).ok, false);
  assert.ok(![...sw.storage.values()].some((map) => map.has(`${SITE}/missing.json`)));
});

test('pictures, fonts and sounds come from the store first and touch the network only once', async () => {
  const sw = worker();
  const picture = `${DATA}/user/data/main/b/images/036.webp`;
  await sw.ask(picture);
  sw.net.online = false;
  assert.equal((await sw.ask(picture)).body, `net:${picture}`);
  assert.equal(sw.net.calls.filter((url) => url === picture).length, 1);
});

test('other origins and non-GET requests are left to the browser', async () => {
  const sw = worker();
  assert.equal(await sw.ask('https://pagead2.googlesyndication.com/x.js'), null);
  assert.equal(await sw.ask(`${SITE}/x.json`, 'POST'), null);
});

test('a full or refusing store never costs the answer; any other store failure is not hidden', async () => {
  for (const name of ['QuotaExceededError', 'TypeError']) {
    const putError = Object.assign(new Error('store'), { name });
    assert.equal((await worker({ putError }).ask(`${SITE}/app.js`)).body, `net:${SITE}/app.js`, name);
  }
  await assert.rejects(worker({ putError: new RangeError('bug') }).ask(`${SITE}/app.js`), RangeError);
});

test('an error answer from the network gives way to a kept copy, or passes through when there is none', async () => {
  const sw = worker({ stores: { 'lms-v2': [[`${SITE}/busy.json`, { ok: true, body: 'kept' }]] } });
  assert.equal((await sw.ask(`${SITE}/busy.json`)).body, 'kept');
  assert.equal((await sw.ask(`${SITE}/missing.json`)).ok, false);
});

test('offline, a page never opened falls back to the kept home page; other requests do not', async () => {
  const sw = worker();
  await sw.run('install', {});
  sw.net.online = false;
  assert.equal((await sw.ask(`${SITE}/cau-hoi/12/`, 'GET', 'navigate')).body, './');
  await assert.rejects(sw.ask(`${SITE}/cau-hoi/12/data.json`), TypeError);
});

test('unfilled (dev, or src/web served as is) it listens to nothing', () => {
  assert.deepEqual(Object.keys(worker({ fill: false }).handlers), []);
});
