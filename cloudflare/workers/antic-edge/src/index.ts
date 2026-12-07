export interface Env {
  BACKEND_ORIGIN?: string;
  CACHE_KV?: KVNamespace;
}

const CACHE_TTL_SECONDS = 60;
const KV_EXPIRATION_TTL_SECONDS = 60;
const MAX_CACHEABLE_BODY_BYTES = 2 * 1024 * 1024;
const CACHE_PREFIX = "edge:v3:";
const CANONICAL_HOST = "pardehantic.ir";
const EDGE_HOST = "worker.pardehantic.ir";

// Mirrors the backend ENTITY_MAP entries with publicRead: true.
// Private entities (User and ConsultationRequest) are intentionally excluded.
const PUBLIC_ENTITY_NAMES = new Set([
  "CurtainModel",
  "CurtainCategory",
  "PortfolioCategory",
  "Project",
  "Collection",
  "RenderTemplate",
  "InstallReference",
  "SavedDesign",
  "VirtualWindowSetting",
  "SiteSetting",
]);

const ENTITY_API_PREFIX = "/api/entities/";

function isEntityRoutePath(path: string): boolean {
  return path.startsWith(ENTITY_API_PREFIX) && path.length > ENTITY_API_PREFIX.length;
}

function entityRouteName(path: string): string | null {
  if (!path.startsWith(ENTITY_API_PREFIX)) return null;
  const name = path.slice(ENTITY_API_PREFIX.length).split("/", 1)[0];
  return name || null;
}

function entityCollectionName(path: string): string | null {
  if (!path.startsWith(ENTITY_API_PREFIX)) return null;
  const name = path.slice(ENTITY_API_PREFIX.length);
  return name && !name.includes("/") ? name : null;
}

function isPublicApiPath(path: string): boolean {
  const entityName = entityRouteName(path);
  return (
    path === "/api/catalog" ||
    path.startsWith("/api/catalog/") ||
    path === "/api/search" ||
    path.startsWith("/api/search/") ||
    (entityName !== null && PUBLIC_ENTITY_NAMES.has(entityName))
  ) && !path.includes("/admin");
}

function isAnonymous(request: Request): boolean {
  return !request.headers.has("authorization") && !request.headers.has("cookie");
}

function isPublicRequest(request: Request): boolean {
  return (
    (request.method === "GET" || request.method === "HEAD") &&
    isAnonymous(request) &&
    isPublicApiPath(new URL(request.url).pathname)
  );
}

function isJsonAccept(request: Request): boolean {
  const accept = (request.headers.get("accept") || "*/*").toLowerCase();
  return (
    !accept.includes("text/html") &&
    !accept.includes("text/markdown") &&
    (accept.includes("application/json") || accept.includes("*/*"))
  );
}

function isPublicCacheable(request: Request): boolean {
  if (request.method !== "GET" || !isPublicRequest(request)) return false;

  // Preserve explicit refresh, conditional and partial-request semantics.
  if (
    request.headers.has("range") ||
    request.headers.has("if-range") ||
    request.headers.has("if-none-match") ||
    request.headers.has("if-modified-since") ||
    /(?:^|[,\s])(no-cache|no-store|max-age=0)(?:$|[,\s=])/i.test(
      request.headers.get("cache-control") || "",
    ) ||
    /no-cache/i.test(request.headers.get("pragma") || "")
  ) {
    return false;
  }

  const url = new URL(request.url);
  const entityName = entityCollectionName(url.pathname);
  if (entityName !== null) {
    if (url.hostname !== CANONICAL_HOST || !PUBLIC_ENTITY_NAMES.has(entityName)) return false;
    const origin = request.headers.get("origin");
    return (!origin || origin === `https://${CANONICAL_HOST}`) && isJsonAccept(request);
  }

  return url.hostname === EDGE_HOST;
}

function corsHeaders(request: Request): Headers {
  const headers = new Headers();
  if (isPublicRequest(request)) {
    headers.set("access-control-allow-origin", "*");
  }
  return headers;
}

function json(data: unknown, request: Request, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  for (const [name, value] of corsHeaders(request)) headers.set(name, value);
  return new Response(JSON.stringify(data), { ...init, headers });
}

function backendUrl(env: Env, request: Request): URL | null {
  if (!env.BACKEND_ORIGIN) return null;

  try {
    const incoming = new URL(request.url);
    const origin = new URL(env.BACKEND_ORIGIN);

    if (
      origin.protocol !== "https:" ||
      origin.hostname !== CANONICAL_HOST ||
      origin.username ||
      origin.password ||
      origin.port ||
      origin.hostname === incoming.hostname
    ) {
      return null;
    }

    return new URL(`${incoming.pathname}${incoming.search}`, origin);
  } catch {
    return null;
  }
}

function normalizedCacheUrl(request: Request): URL {
  const url = new URL(request.url);
  url.searchParams.sort();
  return url;
}

function cacheKey(request: Request): string | null {
  const url = normalizedCacheUrl(request);
  const accept = request.headers.get("accept") || "*/*";
  const encoding = request.headers.get("accept-encoding") || "";
  const origin = request.headers.get("origin") || "";
  const key = `${CACHE_PREFIX}${url.hostname}${url.pathname}?${url.searchParams.toString()}|accept:${accept}|encoding:${encoding}|origin:${origin}`;
  return key.length <= 480 ? key : null;
}

function cacheRequest(request: Request): Request {
  const url = normalizedCacheUrl(request);
  const headers = new Headers();
  headers.set("accept", request.headers.get("accept") || "*/*");
  const encoding = request.headers.get("accept-encoding");
  if (encoding) headers.set("accept-encoding", encoding);
  const origin = request.headers.get("origin");
  if (origin) headers.set("origin", origin);
  return new Request(url.toString(), { method: "GET", headers });
}

// KV is reserved for stable, low-cardinality category lists. Dynamic model,
// project, and search filters use the Workers Cache API only.
function shouldUseKvCache(request: Request): boolean {
  const url = new URL(request.url);
  const isCategoryList =
    url.pathname === "/api/catalog/categories" ||
    (url.hostname === CANONICAL_HOST && url.pathname === "/api/entities/CurtainCategory");
  if (!isCategoryList) return false;

  const allowed = new Set(["limit", "sort_by", "catalog_only"]);
  const seen = new Set<string>();
  for (const [key, value] of url.searchParams) {
    if (!allowed.has(key) || seen.has(key)) return false;
    seen.add(key);
    if (key === "sort_by" && value !== "order") return false;
    if (key === "catalog_only" && value !== "true" && value !== "false") return false;
    if (key === "limit" && !["100", "200", "500"].includes(value)) return false;
  }
  return url.searchParams.size <= 3;
}

function isCacheableResponse(response: Response): boolean {
  if (
    response.status !== 200 ||
    response.headers.has("set-cookie") ||
    !response.headers.get("content-type")?.toLowerCase().includes("application/json")
  ) {
    return false;
  }

  const directives = (response.headers.get("cache-control") || "").toLowerCase();
  if (/(?:^|[,\s])(private|no-store|no-cache|must-revalidate|proxy-revalidate)(?:$|[,\s=])/.test(directives)) {
    return false;
  }

  const vary = (response.headers.get("vary") || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return vary.every((value) => value === "accept" || value === "accept-encoding" || value === "origin");
}

function setCacheVary(headers: Headers): void {
  const values = (headers.get("vary") || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const normalized = new Set(values.map((value) => value.toLowerCase()));
  if (!normalized.has("accept")) values.push("Accept");
  if (!normalized.has("accept-encoding")) values.push("Accept-Encoding");
  if (!normalized.has("origin")) values.push("Origin");
  headers.set("vary", values.join(", "));
}

function getEdgeCache(): Cache | null {
  try {
    const cacheStorage = globalThis.caches as unknown as { default?: Cache } | undefined;
    return cacheStorage?.default ?? null;
  } catch {
    return null;
  }
}

function scheduleBackground(ctx: ExecutionContext, tasks: Promise<unknown>[]): Promise<unknown> | undefined {
  const pending = Promise.allSettled(tasks);
  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(pending);
    return undefined;
  }
  return pending;
}

function withCacheStatus(response: Response, request: Request, status: "HIT" | "MISS"): Response {
  const headers = new Headers(response.headers);
  headers.set("x-antic-cache", status);
  headers.set("x-antic-edge", "1");
  for (const [name, value] of corsHeaders(request)) headers.set(name, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function readBodyWithinLimit(response: Response, maxBytes: number): Promise<ArrayBuffer | null> {
  if (!response.body) return new ArrayBuffer(0);

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output.buffer as ArrayBuffer;
}

async function readCached(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response | null> {
  const cache = getEdgeCache();
  const requestKey = cacheRequest(request);

  if (cache) {
    try {
      const hit = await cache.match(requestKey);
      if (hit) return withCacheStatus(hit, request, "HIT");
    } catch {
      // Local edge cache is optional; continue to the shared cache/origin.
    }
  }

  const key = shouldUseKvCache(request) ? cacheKey(request) : null;
  if (!env.CACHE_KV || !key) return null;

  let value: ArrayBuffer | null = null;
  try {
    const kvReader = env.CACHE_KV as unknown as {
      get(
        key: string,
        options: { type: "arrayBuffer"; cacheTtl: number },
      ): Promise<ArrayBuffer | null>;
    };
    value = await kvReader.get(key, {
      type: "arrayBuffer",
      cacheTtl: KV_EXPIRATION_TTL_SECONDS,
    });
  } catch {
    return null;
  }
  if (!value) return null;

  const response = new Response(value, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=0, s-maxage=${CACHE_TTL_SECONDS}`,
      "vary": "Accept, Accept-Encoding, Origin",
      "access-control-allow-origin": "*",
      "x-antic-cache": "HIT",
      "x-antic-edge": "1",
    },
  });

  if (cache) {
    const copy = response.clone();
    const pending = scheduleBackground(ctx, [
      cache.put(requestKey, copy).catch(() => undefined),
    ]);
    if (pending) await pending;
  }
  return response;
}

async function proxy(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const incoming = new URL(request.url);
  let response: Response;

  if (incoming.hostname === CANONICAL_HOST) {
    // For a Route Worker, fetch(request) is the documented origin pass-through.
    // Do not construct a second same-zone URL: it can re-enter a Worker route
    // and fail with Cloudflare error 1042.
    response = await fetch(request);
  } else {
    // Entity routes are attached to the canonical host. Refuse them on the
    // edge subdomain rather than proxying back into the same-zone route.
    if (incoming.hostname === EDGE_HOST && isEntityRoutePath(incoming.pathname)) {
      return json({ error: "Use the canonical API hostname for this endpoint" }, request, {
        status: 404,
      });
    }

    const target = backendUrl(env, request);
    if (!target) {
      return json(
        { error: "Edge backend is not configured or would create a proxy loop" },
        request,
        { status: 503 },
      );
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
    response = await fetch(proxied);
  }

  const cacheable = isPublicCacheable(request) && isCacheableResponse(response);
  const useKvCache = cacheable && shouldUseKvCache(request) && Boolean(env.CACHE_KV);
  const output = new Response(response.body, response);

  if (cacheable) {
    output.headers.set(
      "cache-control",
      `public, max-age=0, s-maxage=${CACHE_TTL_SECONDS}`,
    );
    output.headers.set("x-antic-cache", "MISS");
    setCacheVary(output.headers);
  } else if (
    isPublicApiPath(incoming.pathname) ||
    (incoming.hostname === CANONICAL_HOST && isEntityRoutePath(incoming.pathname))
  ) {
    // The Worker route patterns also catch entity-detail suffixes. Keep those
    // uncached even if the origin accidentally labels them as publicly cacheable.
    output.headers.set("cache-control", "private, no-store");
  }

  output.headers.set("x-antic-edge", "1");
  for (const [name, value] of corsHeaders(request)) output.headers.set(name, value);

  if (cacheable) {
    const contentLength = Number(response.headers.get("content-length") || 0);
    const cache = getEdgeCache();
    const key = useKvCache ? cacheKey(request) : null;
    const canStore = Boolean(cache || (env.CACHE_KV && key));

    if (canStore && (!contentLength || contentLength <= MAX_CACHEABLE_BODY_BYTES)) {
      const storeTask = readBodyWithinLimit(output.clone(), MAX_CACHEABLE_BODY_BYTES).then(async (body) => {
        if (body === null) return;

        const storedResponse = new Response(body.slice(0), {
          status: output.status,
          statusText: output.statusText,
          headers: output.headers,
        });
        const tasks: Promise<unknown>[] = [];

        if (cache) {
          tasks.push(cache.put(cacheRequest(request), storedResponse.clone()).catch(() => undefined));
        }
        if (env.CACHE_KV && key) {
          tasks.push(
            env.CACHE_KV.put(key, body, {
              expirationTtl: KV_EXPIRATION_TTL_SECONDS,
            }).catch(() => undefined),
          );
        }
        await Promise.allSettled(tasks);
      }).catch(() => undefined);

      const pending = scheduleBackground(ctx, [storeTask]);
      if (pending) await pending;
    }
  }

  return output;
}

async function handleHealth(env: Env, request: Request): Promise<Response> {
  return json(
    {
      ok: true,
      service: "antic-edge",
      backendConfigured: Boolean(env.BACKEND_ORIGIN),
      cacheKvConfigured: Boolean(env.CACHE_KV),
      localCacheAvailable: Boolean(getEdgeCache()),
    },
    request,
  );
}

const handler = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === EDGE_HOST && isEntityRoutePath(url.pathname)) {
      return json({ error: "Use the canonical API hostname for this endpoint" }, request, {
        status: 404,
      });
    }

    if (request.method === "OPTIONS") {
      if (url.hostname === CANONICAL_HOST && isEntityRoutePath(url.pathname)) {
        return proxy(request, env, ctx);
      }

      const headers = corsHeaders(request);
      if (isPublicApiPath(url.pathname) && isAnonymous(request)) {
        headers.set("access-control-allow-origin", "*");
        headers.set("access-control-allow-headers", "content-type");
        headers.set("access-control-allow-methods", "GET,HEAD,OPTIONS");
        headers.set("access-control-max-age", "86400");
      }
      headers.set("cache-control", "no-store");
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === "/health" || url.pathname === "/api/health") {
      return handleHealth(env, request);
    }

    if (!["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
      return json(
        { error: "Method not allowed" },
        request,
        {
          status: 405,
          headers: { allow: "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS" },
        },
      );
    }

    if (isPublicCacheable(request)) {
      const cached = await readCached(request, env, ctx);
      if (cached) return cached;
    }

    return proxy(request, env, ctx);
  },
};

export { cacheKey, isPublicCacheable, shouldUseKvCache };
export default handler;
