/* =========================================================================
   FAMILY ESCAPE — SERVICE WORKER (PWA Offline Support & Fast Caching)
   Network-first for code/HTML so updates land immediately; cache-first for
   heavy sprite/backdrop assets so mobile launch is near-instant & offline-ready.
   ========================================================================= */
const CACHE_NAME = 'family-escape-pwa-v23';
const CORE_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icon-512.svg',
  './assets/asset-manifest.json',
  './assets/heroes/cody_anim.png',
  './assets/heroes/megan_anim.png',
  './assets/heroes/shep_anim.png',
  './assets/heroes/scooby_anim.png',
  './assets/heroes/brigitte_anim.png',
  './assets/heroes/charlie_anim.png',
  './assets/enemies_anim.png',
  './assets/flyers_anim.png',
  './assets/bosses_anim.png',
  './assets/boss_mothership_anim.png',
  './assets/boss_tremor_anim.png',
  './assets/cards/cody.jpg',
  './assets/cards/megan.jpg',
  './assets/cards/shep.jpg',
  './assets/cards/scooby.jpg',
  './assets/cards/brigitte.jpg',
  './assets/cards/charlie.jpg',
  './src/styles.css',
  './src/config.js',
  './src/assets.js',
  './src/audio.js',
  './src/comic.js',
  './src/jukebox.js',
  './src/photomode.js',
  './src/worldmap.js',
  './src/heroes.js',
  './src/levels.js',
  './src/sandbox.js',
  './src/gamepad.js',
  './src/engine.js',
  './src/ui.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_SHELL).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isCodeOrDoc =
    req.mode === 'navigate' ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.json');

  if (isCodeOrDoc) {
    // Network-first so fresh GitHub Pages pushes apply right away, fallback to cache offline
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
  } else {
    // Cache-first for images/art assets
    event.respondWith(
      caches.match(req).then(cached => {
        if (cached) return cached;
        return fetch(req).then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
  }
});
