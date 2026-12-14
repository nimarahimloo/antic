// Best-effort warm-up of the Next.js image optimizer cache for above-the-fold
// images on key public pages, so first visitors after a deploy do not pay
// per-image generation latency. Extracts /_next/image URLs from live HTML
// and requests them from the local origin. Never fails the caller.
//
// Usage: node scripts/warm-next-images.mjs [baseUrl]
const BASE = (process.argv[2] || "http://127.0.0.1:3000").replace(/\/+$/, "");
const PAGES = ["/", "/catalog/", "/catalog/roman/", "/shop/"];
const MAX_IMAGES = 48;
const CONCURRENCY = 4;
const TIMEOUT_MS = 20000;

async function fetchText(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

const urls = new Set();
for (const page of PAGES) {
  try {
    const html = await fetchText(BASE + page);
    for (const m of html.matchAll(/\/_next\/image\/?\?[^"'<>\s]+/g)) {
      urls.add(m[0].replace(/&amp;/g, "&"));
      if (urls.size >= MAX_IMAGES) break;
    }
  } catch (err) {
    console.warn(`warm: could not read ${page}: ${err.message}`);
  }
  if (urls.size >= MAX_IMAGES) break;
}

const queue = [...urls];
let ok = 0;
let failed = 0;
async function worker() {
  while (queue.length) {
    const u = queue.pop();
    try {
      const res = await fetch(BASE + u, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      await res.arrayBuffer();
      if (res.ok) ok++;
      else failed++;
    } catch {
      failed++;
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
console.log(`warm: ${ok}/${urls.size} images warmed (${failed} failed)`);
