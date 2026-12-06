export interface Env {
  BACKEND_ORIGIN?: string;
  DB: D1Database;
  SESSION_KV: KVNamespace;
  CACHE_KV: KVNamespace;
  AI_KV: KVNamespace;
  AI: Ai;
}

const CACHE_TTL_SECONDS = 60;
const MAX_CACHEABLE_BODY_BYTES = 2 * 1024 * 1024;
const CACHE_PREFIX = "edge:v2:";
const PUBLIC_ENTITY_PATHS = new Set([
  "/api/entities/CurtainCategory",
  "/api/entities/CurtainModel",
  "/api/entities/Project",
]);

function json(data: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify(data), { ...init, headers });
}

function backendUrl(env: Env, request: Request): URL | null {
  const incoming = new URL(request.url);

  // A Route Worker can fetch its own zone hostname to reach the configured
  // origin server; same-zone subrequests do not target the Route Worker again.
  if (incoming.hostname === "pardehantic.ir") return incoming;

  if (!env.BACKEND_ORIGIN) return null;
  const origin = env.BACKEND_ORIGIN.replace(/\/$/, "");
  return new URL(`${incoming.pathname}${incoming.search}`, `${origin}/`);
}

function isPublicCacheable(request: Request): boolean {
  if (
    request.method !== "GET" ||
    request.headers.has("authorization") ||
    request.headers.has("cookie")
  ) {
    return false;
  }

  const url = new URL(request.url);
  if (url.hostname === "pardehantic.ir") {
    const origin = request.headers.get("origin");
    return PUBLIC_ENTITY_PATHS.has(url.pathname) &&
      (!origin || origin === "https://pardehantic.ir") &&
      isJsonAccept(request);
  }

  return url.pathname === "/api/catalog" ||
    url.pathname.startsWith("/api/catalog/") ||
    url.pathname === "/api/search" ||
    url.pathname.startsWith("/api/search/");
}

function isJsonAccept(request: Request): boolean {
  const accept = (request.headers.get("accept") || "*/*").toLowerCase();
  return !accept.includes("text/html") &&
    !accept.includes("text/markdown") &&
    (accept.includes("application/json") || accept.includes("*/*"));
}

function cacheKey(request: Request): string | null {
  const url = new URL(request.url);
  url.searchParams.sort();
  const accept = request.headers.get("accept") || "*/*";
  const origin = request.headers.get("origin") || "";
  const key = `${CACHE_PREFIX}${url.pathname}?${url.searchParams.toString()}|accept:${accept}|origin:${origin}`;
  return key.length <= 480 ? key : null;
}

async function readCache(env: Env, key: string): Promise<ArrayBuffer | null> {
  try {
    return await env.CACHE_KV.get(key, "arrayBuffer");
  } catch {
    // Cache is an optimization, never a dependency for API availability.
    return null;
  }
}

function canCacheResponse(response: Response): boolean {
  if (
    response.status !== 200 ||
    response.headers.has("set-cookie") ||
    !response.headers.get("content-type")?.toLowerCase().includes("application/json")
  ) {
    return false;
  }

  const cacheControl = response.headers.get("cache-control") || "";
  if (/(private|no-store|no-cache)/i.test(cacheControl)) return false;

  const vary = (response.headers.get("vary") || "")
    .split(",")
    .map((value) => value.trim().toLowerCase());
  return vary.every((value) => value === "" || value === "accept" || value === "origin");
}

async function proxy(request: Request, env: Env): Promise<Response> {
  const target = backendUrl(env, request);
  if (!target) {
    return json({ error: "Edge backend is not configured" }, { status: 503 });
  }

  const headers = new Headers(request.headers);
  headers.set("x-antic-edge", "1");
  headers.delete("host");

  const proxied = new Request(target, {
    method: request.method,
    headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
    redirect: "manual",
  });

  const response = await fetch(proxied);
  const output = new Response(response.body, response);
  output.headers.set("x-antic-edge", "1");
  return output;
}

async function handleHealth(env: Env): Promise<Response> {
  let database = "unverified";
  try {
    await env.DB.prepare("SELECT 1").first();
    database = "reachable";
  } catch {
    database = "unavailable";
  }

  return json({
    ok: true,
    service: "antic-edge",
    database,
    sessionKvConfigured: Boolean(env.SESSION_KV),
    cacheKvConfigured: Boolean(env.CACHE_KV),
    workersAiConfigured: Boolean(env.AI),
  });
}

const handler = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      // Preserve the backend's explicit CORS policy on the production hostname.
      if (url.hostname === "pardehantic.ir") return proxy(request, env);

      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-headers": "content-type, authorization, cookie",
          "access-control-allow-methods": "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS",
          "access-control-allow-origin": "*",
          "access-control-max-age": "86400",
        },
      });
    }

    if (url.pathname === "/health" || url.pathname === "/api/health") {
      return handleHealth(env);
    }

    if (isPublicCacheable(request) && env.CACHE_KV) {
      const key = cacheKey(request);
      if (key) {
        const cached = await readCache(env, key);
        if (cached) {
          return new Response(cached, {
            headers: {
              "content-type": "application/json; charset=utf-8",
              "cache-control": `public, max-age=${CACHE_TTL_SECONDS}`,
              "x-antic-cache": "HIT",
              "x-antic-edge": "1",
            },
          });
        }

        const response = await proxy(request, env);
        if (canCacheResponse(response)) {
          const contentLength = Number(response.headers.get("content-length") || 0);
          if (!contentLength || contentLength <= MAX_CACHEABLE_BODY_BYTES) {
            const body = await response.clone().arrayBuffer();
            if (body.byteLength <= MAX_CACHEABLE_BODY_BYTES) {
              ctx.waitUntil(
                env.CACHE_KV.put(key, body, { expirationTtl: CACHE_TTL_SECONDS })
                  .catch(() => undefined),
              );
              response.headers.set("x-antic-cache", "MISS");
            }
          }
        }
        return response;
      }
    }

    return proxy(request, env);
  },
};

export { cacheKey, isPublicCacheable };
export default handler;
