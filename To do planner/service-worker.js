// Update this version when changing the list of offline files.
const VERSION = "v4";
const PREFIX =
  "personal-planner-" + encodeURIComponent(self.registration.scope) + "-";
const CACHE = PREFIX + VERSION;
const FILES = [
  "./index.html",
  "./manifest.webmanifest",
  "./javascript/install.js",
  "./javascript/app.js",
  "./javascript/todo.js",
  "./javascript/home-metrics.js",
  "./javascript/steps.js",
  "./javascript/steps-ui.js",
  "./javascript/home.js",
  "./styles/small.css?v=4",
  "./styles/large.css",
  "./styles/home-cards.css",
  "./styles/install.css",
  "./planner-assets/logo.png?v=3",
  "./planner-assets/logo-icon.png?v=4",
  "./planner-icons/planner-192.png?v=3",
  "./planner-icons/planner-512.png?v=3",
  "./planner-icons/planner-maskable.png?v=3",
  "./planner-icons/apple-touch-icon.png?v=3",
  "./images/autum-art.jpeg",
  "./images/koi-art.jpeg",
  "./images/spring-art.jpeg",
  "./images/watercolour-art.jpeg",
  "./planner-assets/autumn-art.png",
  "./planner-assets/koi-art.png",
  "./planner-assets/spring-art.png",
  "./planner-assets/watercolour-art.png",
  "./planner-assets/Mulish.ttf",
  "./planner-assets/Philosopher-Regular.ttf",
  "./planner-assets/dexter-meme.mp3",
  "./planner-assets/the-undertaker.mp3",
  "./planner-assets/faaah.mp3",
  "./planner-assets/jehovah.mp3",
  "./planner-assets/oh-my-god-wow.mp3",
  "./planner-assets/voice1.mp3",
  "./planner-assets/voice2.mp3",
  "./planner-assets/voice3.mp3",
  "./planner-assets/kiss-me-before.mp3",
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(PREFIX) && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
async function cachedRange(response, range) {
  const bytes = await response.arrayBuffer();
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2]
    ? Math.min(Number(match[2]), bytes.byteLength - 1)
    : bytes.byteLength - 1;
  if (start > end || start >= bytes.byteLength) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": "bytes */" + bytes.byteLength },
    });
  }
  return new Response(bytes.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": response.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${bytes.byteLength}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    !request.url.startsWith(self.registration.scope)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const range = request.headers.get("Range");
      const cached = await cache.match(request.url);
      if (range && cached) {
        const partial = await cachedRange(cached, range);
        if (partial) return partial;
      }
      // Fetch updates when online and keep a local copy for the next offline visit.
      try {
        const response = await fetch(request);
        if (response.ok && response.status === 200 && !range) {
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        if (cached) return cached;
        if (request.mode === "navigate")
          return (
            (await cache.match(
              new URL("./index.html", self.registration.scope),
            )) || Response.error()
          );
        return Response.error();
      }
    })(),
  );
});
