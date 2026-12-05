/* Keeps the app and its data on the device so it opens without a network (decision 0018). `npm run site` fills VERSION, FILES and DATA; unfilled (dev, or src/web served as is) it keeps nothing. */
const VERSION = '__VERSION__';
const FILES = /* FILES */[];
const DATA = '__DATA__';
const STORE = `lms-${VERSION}`;
const MEDIA = /\.(webp|png|jpe?g|svg|woff2)$/;

/** Keep a good answer; a full or refusing store never costs the learner the answer itself. */
async function keep(request, response) {
  if (!response.ok) return response;
  try {
    await (await caches.open(STORE)).put(request, response.clone());
  } catch (error) {
    if (!['QuotaExceededError', 'TypeError'].includes(error.name)) throw error;
  }
  return response;
}

async function kept(request) {
  return (await caches.match(request, { ignoreSearch: true })) ?? (request.mode === 'navigate' ? caches.match('./') : undefined);
}

async function networkFirst(request) {
  let response;
  try {
    response = await fetch(request, request.mode === 'navigate' ? undefined : { cache: 'no-cache' });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    const copy = await kept(request);
    if (copy) return copy;
    throw error;
  }
  return response.ok ? keep(request, response) : (await kept(request)) ?? response;
}

async function cacheFirst(request) {
  return (await caches.match(request)) ?? keep(request, await fetch(request));
}

if (VERSION !== '__VERSION__') {
  self.addEventListener('install', (event) => event.waitUntil(caches.open(STORE).then((store) => store.addAll(FILES))));

  self.addEventListener('activate', (event) => event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name !== STORE).map((name) => caches.delete(name))))));

  self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== 'GET' || ![self.location.origin, DATA].includes(url.origin)) return;
    event.respondWith(MEDIA.test(url.pathname) ? cacheFirst(request) : networkFirst(request));
  });
}
