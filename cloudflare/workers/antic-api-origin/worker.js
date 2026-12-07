const DEFAULT_ORIGIN = "https://pardehantic.ir";
const ALLOWED_ORIGINS = new Set([
  "https://pardehantic.ir",
  "https://www.pardehantic.ir",
]);
const ALLOWED_METHODS = "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS";
const ALLOWED_HEADERS = "authorization,content-type,x-requested-with";

function corsHeaders(origin) {
  const headers = new Headers();
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-credentials", "true");
    headers.set("vary", "Origin");
  }
  return headers;
}

function json(data, status = 200, headers = new Headers()) {
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify(data), { status, headers });
}

function resolveTarget(request, env) {
  const incoming = new URL(request.url);
  const configuredOrigin = env.ORIGIN_URL || DEFAULT_ORIGIN;
  const origin = new URL(configuredOrigin);
  if (origin.protocol !== "https:" || origin.hostname !== "pardehantic.ir" || origin.username || origin.password || origin.port || origin.origin === incoming.origin) {
    return null;
  }
  return new URL(`${incoming.pathname}${incoming.search}`, origin);
}

function preflight(request) {
  const origin = request.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return new Response(null, { status: 403, headers: { "cache-control": "no-store" } });
  }
  const headers = corsHeaders(origin);
  if (origin) {
    headers.set("access-control-allow-methods", ALLOWED_METHODS);
    headers.set("access-control-allow-headers", ALLOWED_HEADERS);
    headers.set("access-control-max-age", "600");
  }
  headers.set("cache-control", "no-store");
  return new Response(null, { status: 204, headers });
}

const handler = {
  async fetch(request, env) {
    const incoming = new URL(request.url);

    if (request.method === "OPTIONS") return preflight(request);

    if (incoming.pathname === "/health" && request.method === "GET") {
      const headers = new Headers(corsHeaders(request.headers.get("origin")));
      return json({
        ok: true,
        service: "antic-api-origin",
        originConfigured: Boolean(env.ORIGIN_URL || DEFAULT_ORIGIN),
      }, 200, headers);
    }

    if (!["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
      return json({ error: "Method not allowed" }, 405, new Headers({ allow: ALLOWED_METHODS }));
    }

    let target;
    try {
      target = resolveTarget(request, env);
    } catch {
      target = null;
    }
    if (!target) {
      return json({ error: "Origin is not configured or would create a proxy loop" }, 503);
    }

    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.set("x-forwarded-host", incoming.host);
    headers.set("x-forwarded-proto", incoming.protocol.slice(0, -1));
    headers.set("x-antic-origin", "1");

    const clientIp = request.headers.get("cf-connecting-ip");
    if (clientIp) headers.set("x-forwarded-for", clientIp);

    const upstreamRequest = new Request(target, {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
      redirect: "manual",
    });

    const upstream = await fetch(upstreamRequest);
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.set("x-worker-proxy", "antic-api-origin");
    for (const [name, value] of corsHeaders(request.headers.get("origin"))) {
      responseHeaders.set(name, value);
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  },
};

export default handler;
