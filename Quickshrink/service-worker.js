const CACHE_NAME = 'quickshrink-shell-v4';
const APP_FILES = [
  './',
  './index.html',
  './images.html',
  './about.html',
  './privacy.html',
  './guides.html',
  './terms.html',
  './contact.html',
  './style.css',
  './large.css',
  './small.css',
  './app.js',
  './video-trimmer.js',
  './video-trimmer.css',
  './image.js',
  './about.js',
  './pwa.js',
  './theme.js',
  './manifest.webmanifest',
  './icon.svg',
  './ffmpeg.min.js',
  './814.ffmpeg.js',
  './ffmpeg-core.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith('quickshrink-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isMediaEngine = url.pathname.endsWith('/ffmpeg-core.wasm');
  if (isMediaEngine) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return await caches.match(request)
      || await caches.match('./index.html')
      || Response.error();
  }
}


