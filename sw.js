/* Keeps the app and its data on the device so it opens without a network (decision 0018). `npm run site` fills VERSION, FILES and DATA; unfilled (dev, or src/web served as is) it keeps nothing. */
const VERSION = "7e92296-eaacf5a";
const FILES = ["./","assets/brand/apple-touch-icon.png","assets/brand/goat-licence.svg","assets/brand/icon-192.png","assets/brand/icon-512.png","assets/brand/icon-maskable-512.png","assets/donate-qr.png","assets/fonts/montserrat-latin-ext.woff2","assets/fonts/montserrat-latin.woff2","assets/fonts/montserrat-vietnamese.woff2","assets/game-hub.css","assets/game.css","assets/ride.css","assets/sign-match.css","assets/style.css","business/ask.js","business/backup.js","business/catalog.js","business/classes.js","business/consent.js","business/course.js","business/exam.js","business/game-daily.js","business/game-maps.js","business/game-unlocks.js","business/game.js","business/journey.js","business/news.js","business/path.js","business/progress.js","business/random.js","business/rehearsal.js","business/ride-sim.js","business/services.js","business/sign-match.js","business/stages.js","business/stats.js","business/voice-queue.js","business/weak.js","config.json","data/load-error.js","data/repository.js","data/storage.js","index.html","manifest.webmanifest","presentation/app.js","presentation/catalog-page.js","presentation/course-map.js","presentation/format.js","presentation/game-art.js","presentation/game-daily.js","presentation/game-garage.js","presentation/game-map-pick.js","presentation/game-maps-art.js","presentation/game-music.js","presentation/game-page.js","presentation/game-share.js","presentation/game-sprites.js","presentation/learn-page.js","presentation/me-page.js","presentation/news-page.js","presentation/play-hub.js","presentation/ride-page.js","presentation/share.js","presentation/sign-match-page.js","presentation/sim-page.js","presentation/sound.js","presentation/stats-page.js","presentation/views.js"];
const DATA = "https://raw.githubusercontent.com";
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
