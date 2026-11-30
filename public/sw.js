/*
 * Small, hand-maintained service worker.
 *
 * Only fingerprinted Next.js build assets are cached, and only after they are
 * requested. HTML, API responses, authenticated routes, uploads and original
 * gallery images are never precached or stored by this worker.
 */
const CACHE_PREFIX = "antic-next-static-";
const CACHE_NAME = "antic-next-static-v2";
const OFFLINE_FALLBACK = "/offline.html";
const MAX_STATIC_ENTRIES = 160;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.add(new Request(OFFLINE_FALLBACK, { cache: "reload" }));
      // Activate the replacement immediately so clients stop using the stale
      // Workbox precache manifest from the previous deployment.
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const obsolete = names.filter(
        (name) =>
          (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) ||
          name.startsWith("workbox-precache-") ||
          name.startsWith("workbox-runtime-")
      );
      await Promise.all(obsolete.map((name) => caches.delete(name)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache HTML. Keep authenticated and personalized documents network-only.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(CACHE_NAME);
          return (
            (await cache.match(OFFLINE_FALLBACK)) ||
            new Response("اتصال اینترنت در دسترس نیست.", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        }
      })()
    );
    return;
  }

  // Next.js fingerprints files under this path; the origin marks them immutable.
  if (!url.pathname.startsWith("/_next/static/")) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;

      const response = await fetch(request);
      const cacheControl = response.headers.get("cache-control") || "";

      if (response.ok && response.type === "basic" && /immutable/i.test(cacheControl)) {
        await cache.put(request, response.clone());

        const keys = (await cache.keys()).filter((key) =>
          new URL(key.url).pathname.startsWith("/_next/static/")
        );
        if (keys.length > MAX_STATIC_ENTRIES) {
          const excess = keys.slice(0, keys.length - MAX_STATIC_ENTRIES);
          await Promise.all(excess.map((key) => cache.delete(key)));
        }
      }

      return response;
    })()
  );
});
