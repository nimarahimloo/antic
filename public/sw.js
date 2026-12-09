/*
 * Stability-first service worker.
 *
 * Earlier versions cached fingerprinted /_next/static/* responses inside
 * FetchEvent.respondWith() and awaited cache.put() before returning the
 * response. On unstable connections that await can reject the response
 * promise (Firefox: NS_ERROR_NET_PARTIAL_TRANSFER), which breaks chunks and
 * fonts, and it delays every uncached asset until the cache write finishes.
 *
 * Cloudflare already serves /_next/static/* with a one-year immutable cache,
 * so this worker no longer intercepts requests. It only clears caches left by
 * older workers, activates immediately, and reloads controlled pages so they
 * stop running the previous worker.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.map((name) => caches.delete(name)));
      await self.clients.claim();

      // Reload controlled pages once so they stop using the previous worker.
      const clients = await self.clients.matchAll({ type: "window" });
      await Promise.all(
        clients.map(async (client) => {
          try {
            await client.navigate(client.url);
          } catch {
            // Ignore clients that cannot be navigated.
          }
        })
      );
    })()
  );
});
