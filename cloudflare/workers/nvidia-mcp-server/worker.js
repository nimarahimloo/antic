const PUBLIC_ENTITY_API = "https://pardehantic.ir/api/entities";
const PROTOCOL_VERSION = "2025-06-18";
const MAX_BODY_BYTES = 64 * 1024;

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, mcp-protocol-version, authorization",
};

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

async function fetchEntity(entity, query = "") {
  const url = `${PUBLIC_ENTITY_API}/${entity}${query ? `?${query}` : ""}`;
  const res = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const err = new Error(`Entity API ${entity} returned HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

const TOOLS = [
  {
    name: "list_categories",
    description: "دسته‌بندی‌های واقعی کاتالوگ پرده آنتیک را برمی‌گرداند.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "search_models",
    description: "مدل‌های پرده را با عبارت، دسته‌بندی یا مشخصات جست‌وجو می‌کند.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", maxLength: 160 },
        category_slug: { type: "string", maxLength: 100 },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_model",
    description: "جزئیات یک مدل پرده را با شناسه آن دریافت می‌کند.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", minLength: 1, maxLength: 120 } },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "list_projects",
    description: "پروژه‌های واقعی و نمونه‌کارهای پرده آنتیک را برمی‌گرداند.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
];

async function handleToolsCall(params) {
  const name = params?.name;
  const args = params?.arguments || {};
  try {
    if (name === "list_categories") {
      const data = await fetchEntity("CurtainCategory", "limit=50");
      return { content: [{ type: "text", text: JSON.stringify(data) }], isError: false };
    }
    if (name === "search_models") {
      const q = new URLSearchParams();
      if (args.query) q.set("q", String(args.query));
      if (args.category_slug) q.set("category", String(args.category_slug));
      q.set("limit", String(args.limit || 20));
      const data = await fetchEntity("CurtainModel", q.toString());
      return { content: [{ type: "text", text: JSON.stringify(data) }], isError: false };
    }
    if (name === "get_model") {
      const id = String(args.id || "");
      const data = await fetchEntity(`CurtainModel/${encodeURIComponent(id)}`);
      return { content: [{ type: "text", text: JSON.stringify(data) }], isError: false };
    }
    if (name === "list_projects") {
      const data = await fetchEntity("Project", "limit=50");
      return { content: [{ type: "text", text: JSON.stringify(data) }], isError: false };
    }
    return {
      content: [{ type: "text", text: JSON.stringify({ error: `Unknown tool: ${name}`, status: 404 }) }],
      isError: true,
    };
  } catch (err) {
    const status = err?.status || 500;
    return {
      content: [{ type: "text", text: JSON.stringify({ error: err?.message || "Tool failed", status }) }],
      isError: true,
    };
  }
}

async function handleRpc(message, env) {
  if (!message || typeof message !== "object") {
    return { response: rpcError(null, -32600, "Invalid Request") };
  }
  const { id, method, params } = message;
  const isNotification = id === undefined || id === null;

  if (method === "initialize") {
    return {
      response: {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: "pardehantic-ai-mcp", version: "1.0.0" },
        },
      },
      protocolVersion: PROTOCOL_VERSION,
    };
  }
  if (method === "notifications/initialized") return { notification: true };
  if (method === "tools/list") {
    return { response: { jsonrpc: "2.0", id, result: { tools: TOOLS } } };
  }
  if (method === "tools/call") {
    const result = await handleToolsCall(params || {});
    return { response: { jsonrpc: "2.0", id, result } };
  }
  if (isNotification) return { notification: true };
  return { response: rpcError(id, -32601, "Method not found") };
}

const worker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: JSON_HEADERS });
    }
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ status: "ok", service: "pardehantic-ai-mcp", protocolVersion: PROTOCOL_VERSION });
    }
    if (url.pathname !== "/mcp" || request.method !== "POST") {
      return json({ error: "Not Found" }, 404);
    }
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return json(rpcError(null, -32600, "Request too large"), 413);
    }
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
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
    const handled = await handleRpc(message, env);
    if (handled.notification || !handled.response) {
      return new Response(null, { status: 202, headers: JSON_HEADERS });
    }
    const version =
      handled.protocolVersion || request.headers.get("mcp-protocol-version") || PROTOCOL_VERSION;
    return json(handled.response, 200, { "mcp-protocol-version": version });
  },
};

export default worker;
