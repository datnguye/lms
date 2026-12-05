import { matches, parseSource, pick } from './feed.js';
import SETTINGS from './sources.js';

const KEEP = 10 * 60 * 1000;
const HEAD = 64 * 1000;
const TIMEOUT = 8000;
const SOURCE_DOWN = ['TypeError', 'RangeError', 'TimeoutError', 'AbortError'];
const CACHE_KEY = 'https://news.cache/body';

/** The first `limit` bytes of a response as text: feeds put the newest items first, and the free plan allows 10 ms of CPU. */
export async function readHead(response, limit) {
  const reader = response.body.getReader();
  const parts = [];
  let size = 0;
  while (size < limit) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
  }
  await reader.cancel();
  return new Blob(parts).text();
}

/**
 * The news server: GET only, from configured origins only, reading configured sources only. Each source is read at most once every
 * ten minutes per isolate, concurrent misses share one read, and the built answer is shared through `cache` (the Cache API) too.
 */
export function createHandler({ fetch, now, config, cache = null, timeout = TIMEOUT }) {
  const kept = new Map();

  async function readUrl(url, kind) {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
    if (!response.ok) throw new RangeError(`${url}: HTTP ${response.status}`);
    return parseSource(await readHead(response, HEAD), kind);
  }

  async function read(source) {
    try {
      const lists = await Promise.all(source.urls.map((url) => readUrl(url, source.kind)));
      return { ok: true, items: lists.flat().filter((i) => !source.filter || matches(i, config.keywords)).map((i) => ({ source: source.id, ...i })) };
    } catch (error) {
      if (!SOURCE_DOWN.includes(error.name)) throw error;
      return { ok: false, items: [] };
    }
  }

  function readSource(source) {
    const hit = kept.get(source.id);
    if (hit && now() - hit.at < KEEP) return hit.result;
    const result = read(source);
    kept.set(source.id, { at: now(), result });
    return result;
  }

  async function build() {
    const hit = await cache?.match(CACHE_KEY);
    if (hit) return hit.text();
    const sources = await Promise.all(config.sources.map(readSource));
    const { latest, items } = pick(sources.flatMap((r) => r.items), now());
    const body = JSON.stringify({ sources: config.sources.map(({ id, name }, i) => ({ id, name, ok: sources[i].ok })), latest, items });
    await cache?.put(CACHE_KEY, new Response(body, { headers: { 'Cache-Control': `max-age=${KEEP / 1000}` } }));
    return body;
  }

  return async (request) => {
    const origin = request.headers.get('Origin');
    if (request.method !== 'GET') return new Response(null, { status: 405 });
    if (!config.origins.includes(origin)) return new Response(null, { status: 403 });
    return new Response(await build(), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Cache-Control': 'no-store' } });
  };
}

/* node:coverage disable */
const handle = createHandler({ fetch: (url, init) => fetch(url, { ...init, headers: { 'User-Agent': 'thibanglai-news' } }), now: () => Date.now(), config: SETTINGS, cache: globalThis.caches?.default ?? null });
/* node:coverage enable */

export default { fetch: (request) => handle(request) };
