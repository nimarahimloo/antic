export interface Env {
  BACKEND_ORIGIN?: string;
  DB: D1Database;
  SESSION_KV: KVNamespace;
  CACHE_KV: KVNamespace;
  AI_KV: KVNamespace;
  AI: Ai;
}

const CACHE_TTL_SECONDS = 60;
const CACHE_PREFIX = "edge:v1:";

function json(data: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify(data), { ...init, headers });
}

function backendUrl(env: Env, request: Request): URL | null {
  if (!env.BACKEND_ORIGIN) return null;
  const origin = env.BACKEND_ORIGIN.replace(/\/$/, "");
  const incoming = new URL(request.url);
  return new URL(`${incoming.pathname}${incoming.search}`, `${origin}/`);
}

function isPublicCacheable(request: Request): boolean {
  const path = new URL(request.url).pathname;
  return request.method === "GET" &&
    request.headers.get("authorization") === null &&
    request.headers.get("cookie") === null &&
    (path === "/api/catalog" || path.startsWith("/api/catalog/") ||
      path === "/api/search" || path.startsWith("/api/search/"));
}

function cacheKey(request: Request): string {
  const url = new URL(request.url);
  return `${CACHE_PREFIX}${url.pathname}${url.search}`;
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

    if (isPublicCacheable(request)) {
      const key = cacheKey(request);
      const cached = await env.CACHE_KV.get(key, "arrayBuffer");
      if (cached) {
        return new Response(cached, {
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": `public, max-age=${CACHE_TTL_SECONDS}`,
            "x-antic-cache": "HIT",
          },
        });
      }

      const response = await proxy(request, env);
      const responseCacheControl = response.headers.get("cache-control") ?? "";
      if (
        response.ok &&
        response.headers.get("set-cookie") === null &&
        !/private|no-store/i.test(responseCacheControl) &&
        response.headers.get("content-type")?.includes("application/json")
      ) {
        const body = await response.clone().arrayBuffer();
        ctx.waitUntil(env.CACHE_KV.put(key, body, { expirationTtl: CACHE_TTL_SECONDS }));
        response.headers.set("x-antic-cache", "MISS");
      }
      return response;
    }

    return proxy(request, env);
  },
};

export default handler;
