const CACHE_NAME = "quickshrink-shell-v7";
const APP_FILES = [
  "./",
  "./index.html",
  "./html/about.html",
  "./html/contact.html",
  "./html/guides.html",
  "./html/images.html",
  "./html/index.html",
  "./html/privacy.html",
  "./html/terms.html",
  "./css/large.css",
  "./css/small.css",
  "./css/style.css",
  "./css/video-trimmer.css",
  "./js/814.ffmpeg.js",
  "./js/about.js",
  "./js/app.js",
  "./js/ffmpeg-core.js",
  "./js/ffmpeg.min.js",
  "./js/image.js",
  "./js/pwa.js",
  "./js/service-worker.js",
  "./js/theme.js",
  "./js/video-trimmer.js",
  "./service-worker.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./images/Choose%20a%20video%20you%20have%20permission%20to%20use.png",
  "./images/Trim%20the%20clip%20or%20choose%20Extract%20audio.png",
  "./images/Download%20your%20result.png",
  "./css/style.css?v=6",
  "./css/style.css?v=5",
  "./css/large.css?v=1",
  "./css/small.css?v=2",
  "./js/theme.js?v=1",
  "./js/image.js?v=2",
  "./js/app.js?v=4",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) => key.startsWith("quickshrink-") && key !== CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    !request.url.startsWith(self.registration.scope)
  )
    return;

  const isMediaEngine = url.pathname.endsWith("/ffmpeg-core.wasm");
  if (isMediaEngine) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (request.mode === "navigate") {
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
    return (
      (await caches.match(request)) ||
      (await caches.match("./html/index.html")) ||
      Response.error()
    );
  }
}
