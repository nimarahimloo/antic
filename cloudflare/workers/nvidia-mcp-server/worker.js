const UPSTREAM = "https://pardehantic.ir/api/mcp/tools";
const PROTOCOL_VERSION = "2025-06-18";
const MAX_BODY_BYTES = 64 * 1024;

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, GET, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-protocol-version"
};

const TOOLS = [
  {
    name: "list_categories",
    description: "دسته‌بندی‌های واقعی کاتالوگ پرده آنتیک را برمی‌گرداند.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false }
  },
  {
    name: "search_models",
    description: "مدل‌های پرده را با عبارت، دسته‌بندی یا مشخصات جست‌وجو می‌کند.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", maxLength: 160 },
        category_slug: { type: "string", maxLength: 100 },
        limit: { type: "integer", minimum: 1, maximum: 50 }
      },
      additionalProperties: false
    }
  },
  {
    name: "get_model",
    description: "جزئیات یک مدل پرده را با شناسه آن دریافت می‌کند.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", minLength: 1, maxLength: 128 } },
      required: ["id"],
      additionalProperties: false
    }
  },
  {
    name: "list_projects",
    description: "نمونه‌کارها و پروژه‌های اجراشده پرده آنتیک را برمی‌گرداند.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "integer", minimum: 1, maximum: 50 } },
      additionalProperties: false
    }
  }
];

const TOOL_NAMES = new Set(TOOLS.map((tool) => tool.name));

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function rpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validId(id) {
  return typeof id === "string" || (typeof id === "number" && Number.isFinite(id));
}

function constantTimeEquals(leftValue, rightValue) {
  if (typeof leftValue !== "string" || typeof rightValue !== "string") return false;
  const left = new TextEncoder().encode(leftValue);
  const right = new TextEncoder().encode(rightValue);
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] || 0) ^ (right[index] || 0);
  }
  return difference === 0;
}

function textContent(value) {
  return [{ type: "text", text: JSON.stringify(value) }];
}

async function readLimitedBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return "";

  const decoder = new TextDecoder();
  let totalBytes = 0;
  let body = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }

      body += decoder.decode(value, { stream: true });
    }

    return body + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

async function callCatalogTool(name, args, env, { forceRefresh = false } = {}) {
  const cacheable = name === "list_categories" || name === "list_projects";
  const cacheKey = cacheable && env.MCP_CATALOG_CACHE
    ? `mcp:catalog:v1:${name}:${JSON.stringify(Object.keys(args).sort().map((key) => [key, args[key]]))}`
    : null;

  if (cacheKey && !forceRefresh) {
    try {
      const cached = await env.MCP_CATALOG_CACHE.get(cacheKey, "json", { cacheTtl: 30 });
      if (isRecord(cached) && Object.prototype.hasOwnProperty.call(cached, "content")) {
        return { content: textContent(cached.content), isError: false };
      }
    } catch {
      // KV is optional; the Backend remains authoritative.
    }
  }

  const backendEndpoint = (env.MCP_BACKEND_URL || UPSTREAM).replace(/\/+$/, "");
  const response = await fetch(`${backendEndpoint}/${encodeURIComponent(name)}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "x-mcp-worker-token": env.MCP_WORKER_TOKEN || ""
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(15000)
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = response.status === 404
      ? "مورد در کاتالوگ پیدا نشد."
      : "سرویس کاتالوگ موقتاً در دسترس نیست.";
    return { isError: true, content: textContent({ error: message, status: response.status }) };
  }

  if (!isRecord(payload) || !("content" in payload)) {
    return { isError: true, content: textContent({ error: "پاسخ نامعتبر از سرویس کاتالوگ دریافت شد." }) };
  }

  if (cacheKey) {
    try {
      await env.MCP_CATALOG_CACHE.put(
        cacheKey,
        JSON.stringify({ content: payload.content }),
        { expirationTtl: 900 },
      );
    } catch {
      // A cache write failure must not fail a successful catalog response.
    }
  }

  return { content: textContent(payload.content), isError: false };
}

async function handleRpc(message, currentEnv, forceCacheRefresh = false) {
  if (!isRecord(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return { response: rpcError(isRecord(message) ? message.id : null, -32600, "Invalid JSON-RPC request") };
  }

  const notification = !Object.prototype.hasOwnProperty.call(message, "id");
  if (!notification && !validId(message.id)) {
    return { response: rpcError(null, -32600, "Invalid JSON-RPC id") };
  }

  if (message.method === "notifications/initialized" || message.method === "notifications/cancelled") {
    return { notification: true };
  }

  if (message.method === "initialize") {
    const requested = isRecord(message.params) ? message.params.protocolVersion : null;
    const supported = ["2025-06-18", "2025-03-26", "2024-11-05"];
    const version = supported.includes(requested) ? requested : PROTOCOL_VERSION;
    return {
      response: rpcResult(message.id, {
        protocolVersion: version,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "pardehantic-catalog-mcp", version: "1.3.1" },
        instructions: "این سرور فقط ابزارهای خواندنی کاتالوگ و نمونه‌کارهای عمومی پرده آنتیک را ارائه می‌کند."
      }),
      protocolVersion: version
    };
  }

  if (message.method === "ping") {
    return { response: rpcResult(message.id, {}) };
  }

  if (message.method === "tools/list") {
    return { response: rpcResult(message.id, { tools: TOOLS }) };
  }

  if (message.method === "tools/call") {
    const params = isRecord(message.params) ? message.params : {};
    const name = params.name;
    const args = params.arguments === undefined ? {} : params.arguments;
    if (typeof name !== "string" || !TOOL_NAMES.has(name)) {
      return { response: rpcError(message.id, -32602, "Unknown tool") };
    }
    if (!isRecord(args)) {
      return { response: rpcError(message.id, -32602, "Tool arguments must be an object") };
    }
    try {
      const refreshable = name === "list_categories" || name === "list_projects";
      const result = await callCatalogTool(name, args, currentEnv, {
        forceRefresh: forceCacheRefresh && refreshable
      });
      return { response: rpcResult(message.id, result) };
    } catch {
      return {
        response: rpcResult(message.id, {
          isError: true,
          content: textContent({ error: "ارتباط با سرویس کاتالوگ برقرار نشد." })
        })
      };
    }
  }

  return notification
    ? { notification: true }
    : { response: rpcError(message.id, -32601, "Method not found") };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: JSON_HEADERS });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        status: "ok",
        service: "pardehantic-ai-mcp",
        transport: "streamable-http",
        protocolVersion: PROTOCOL_VERSION,
        tools: TOOLS.map((tool) => tool.name),
        scope: "public-read-only-catalog",
        inferenceEnabled: false
      });
    }

    if (url.pathname !== "/mcp") {
      return new Response("Not Found", { status: 404, headers: { "cache-control": "no-store" } });
    }

    if (request.method === "GET" || request.method === "DELETE") {
      return new Response(null, { status: 405, headers: { ...JSON_HEADERS, allow: "POST, OPTIONS" } });
    }

    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { ...JSON_HEADERS, allow: "POST, OPTIONS" } });
    }

    if (!env?.MCP_WORKER_TOKEN) {
      return json(rpcError(null, -32603, "MCP origin credential is not configured"), 503);
    }

    const declaredLength = Number(request.headers.get("content-length") || 0);
    if (declaredLength > MAX_BODY_BYTES) {
      return json(rpcError(null, -32600, "Request too large"), 413);
    }

    const raw = await readLimitedBody(request);
    if (raw === null) {
      return json(rpcError(null, -32600, "Request too large"), 413);
    }

    let message;
    try {
      message = JSON.parse(raw);
    } catch {
      return json(rpcError(null, -32700, "Parse error"), 400);
    }

    if (Array.isArray(message)) {
      return json(rpcError(null, -32600, "JSON-RPC batch requests are not supported"), 400);
    }

    const refreshToken = request.headers.get("x-mcp-cache-refresh-token");
    const forceCacheRefresh = Boolean(
      env.MCP_CACHE_REFRESH_TOKEN &&
      constantTimeEquals(refreshToken, env.MCP_CACHE_REFRESH_TOKEN)
    );
    const handled = await handleRpc(message, env, forceCacheRefresh);
    if (handled.notification || !handled.response) {
      return new Response(null, { status: 202, headers: JSON_HEADERS });
    }

    const version = handled.protocolVersion || request.headers.get("mcp-protocol-version") || PROTOCOL_VERSION;
    return json(handled.response, 200, { "mcp-protocol-version": version });
  }
};
