const PUBLIC_ENTITY_API = "https://pardehantic.ir/api/entities";
const PROTOCOL_VERSION = "2025-06-18";
const MAX_BODY_BYTES = 64 * 1024;
const MCP_CATALOG_CACHE_TTL_SECONDS = 300;
const MCP_CATALOG_CACHE_READ_TTL_SECONDS = 60;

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

function validateToolArguments(name, args) {
  const allowed = {
    list_categories: [],
    search_models: ["query", "category_slug", "limit"],
    get_model: ["id"],
    list_projects: ["limit"]
  }[name];
  if (!allowed || Object.keys(args).some((key) => !allowed.includes(key))) return { ok: false };
  if (name === "list_categories") return { ok: Object.keys(args).length === 0, value: {} };
  if (name === "search_models") {
    if (args.query !== undefined && (typeof args.query !== "string" || args.query.length > 160)) return { ok: false };
    if (args.category_slug !== undefined && (typeof args.category_slug !== "string" || args.category_slug.length > 100)) return { ok: false };
    if (args.limit !== undefined && (!Number.isInteger(args.limit) || args.limit < 1 || args.limit > 50)) return { ok: false };
    return { ok: true, value: args };
  }
  if (name === "get_model") {
    if (typeof args.id !== "string" || !args.id.trim() || args.id.trim().length > 128) return { ok: false };
    return { ok: true, value: { id: args.id.trim() } };
  }
  if (args.limit !== undefined && (!Number.isInteger(args.limit) || args.limit < 1 || args.limit > 50)) return { ok: false };
  return { ok: true, value: args };
}

function projectCategory(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? null,
    mechanism: row.mechanism ?? null,
    image: row.image ?? null,
    in_catalog: row.in_catalog ?? true,
    subcategories: Array.isArray(row.subcategories) ? row.subcategories : []
  };
}

function projectModel(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    category_slug: row.category_slug,
    subcategory: row.subcategory ?? null,
    color: row.color ?? null,
    fabric: row.fabric ?? null,
    description: row.description ?? null,
    image: row.image ?? null,
    url: `/curtain/${row.id}`
  };
}

function projectModelDetails(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    category_slug: row.category_slug,
    subcategory: row.subcategory ?? null,
    color: row.color ?? null,
    color_code: row.color_code ?? null,
    fabric: row.fabric ?? null,
    material: row.material ?? null,
    texture: row.texture ?? null,
    description: row.description ?? null,
    image: row.image ?? null,
    install_image: row.install_image ?? null,
    url: `/curtain/${row.id}`
  };
}

function projectProject(row) {
  return {
    id: row.id,
    title: row.title,
    category_slug: row.category_slug,
    subcategory: row.subcategory ?? null,
    description: row.description ?? null,
    cover_image: row.cover_image ?? null,
    images: row.images ?? null
  };
}

async function fetchPublicEntity(env, entity, query = {}, id = null) {
  const base = (env.MCP_PUBLIC_API_URL || PUBLIC_ENTITY_API).replace(/\/+$/, "");
  const url = new URL(id === null ? `${base}/${entity}` : `${base}/${entity}/${encodeURIComponent(id)}`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }
  const response = await fetch(url.toString(), {
    method: "GET",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(15000)
  });
  const payload = await response.json().catch(() => null);
  return { response, payload };
}

async function callCatalogTool(name, args, env) {
  const currentEnv = env || {};
  const cacheable = name === "list_categories" || name === "list_projects";
  const cacheKey = cacheable && currentEnv.MCP_CATALOG_CACHE
    ? `mcp:catalog:v1:${name}:${JSON.stringify(Object.keys(args).sort().map((key) => [key, args[key]]))}`
    : null;

  if (cacheKey) {
    try {
      const cached = await currentEnv.MCP_CATALOG_CACHE.get(cacheKey, "json", { cacheTtl: MCP_CATALOG_CACHE_READ_TTL_SECONDS });
      if (isRecord(cached) && Object.prototype.hasOwnProperty.call(cached, "content")) {
        return { content: textContent(cached.content), isError: false };
      }
    } catch {
      // KV optional
    }
  }

  let content;
  if (name === "list_categories") {
    const { response, payload } = await fetchPublicEntity(currentEnv, "CurtainCategory", { limit: 500, sort_by: "order" });
    if (!response.ok) return { isError: true, content: textContent({ error: "سرویس دسته‌بندی‌ها موقتاً در دسترس نیست.", status: response.status }) };
    if (!Array.isArray(payload)) return { isError: true, content: textContent({ error: "پاسخ نامعتبر از سرویس دسته‌بندی‌ها دریافت شد." }) };
    content = payload.slice().sort((left, right) => Number(left.order ?? 0) - Number(right.order ?? 0) || String(left.name).localeCompare(String(right.name))).map(projectCategory);
  } else if (name === "search_models") {
    const query = String(args.query || "").trim().toLocaleLowerCase("fa");
    const category = String(args.category_slug || "").trim();
    const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
    const { response, payload } = await fetchPublicEntity(currentEnv, "CurtainModel", { limit: 500, sort_by: "-updated_date", category_slug: category || undefined });
    if (!response.ok) return { isError: true, content: textContent({ error: "سرویس جست‌وجوی مدل‌ها موقتاً در دسترس نیست.", status: response.status }) };
    if (!Array.isArray(payload)) return { isError: true, content: textContent({ error: "پاسخ نامعتبر از سرویس مدل‌ها دریافت شد." }) };
    const filtered = query
      ? payload.filter((model) => [model.name, model.code, model.category_slug, model.subcategory || "", model.fabric || "", model.color || "", model.description || ""].join(" ").toLocaleLowerCase("fa").includes(query))
      : payload;
    content = filtered.slice(0, limit).map(projectModel);
  } else if (name === "get_model") {
    const { response, payload } = await fetchPublicEntity(currentEnv, "CurtainModel", {}, args.id);
    if (response.status === 404) return { isError: true, content: textContent({ error: "مورد در کاتالوگ پیدا نشد.", status: 404 }) };
    if (!response.ok) return { isError: true, content: textContent({ error: "سرویس جزئیات مدل موقتاً در دسترس نیست.", status: response.status }) };
    if (!isRecord(payload)) return { isError: true, content: textContent({ error: "پاسخ نامعتبر از سرویس مدل دریافت شد." }) };
    content = projectModelDetails(payload);
  } else if (name === "list_projects") {
    const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 50);
    const { response, payload } = await fetchPublicEntity(currentEnv, "Project", { limit, sort_by: "-updated_date" });
    if (!response.ok) return { isError: true, content: textContent({ error: "سرویس پروژه‌ها موقتاً در دسترس نیست.", status: response.status }) };
    if (!Array.isArray(payload)) return { isError: true, content: textContent({ error: "پاسخ نامعتبر از سرویس پروژه‌ها دریافت شد." }) };
    content = payload.map(projectProject);
  } else {
    return { isError: true, content: textContent({ error: "ابزار ناشناخته است." }) };
  }

  if (cacheKey) {
    try {
      await currentEnv.MCP_CATALOG_CACHE.put(cacheKey, JSON.stringify({ content }), { expirationTtl: MCP_CATALOG_CACHE_TTL_SECONDS });
    } catch {
      // ignore
    }
  }

  return { content: textContent(content), isError: false };
}

async function handleRpc(message, env) {
  const currentEnv = env || {};
  if (!isRecord(message) || message.jsonrpc !== "2.0") {
    return { response: rpcError(null, -32600, "Invalid Request") };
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
    const validation = validateToolArguments(name, args);
    if (!validation.ok) return { response: rpcError(message.id, -32602, "Invalid tool arguments") };
    try {
      const result = await callCatalogTool(name, validation.value, currentEnv);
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

const worker = {
  async queue(batch, env) {
    const backendUrl = env?.AI_QUEUE_BACKEND_URL || "https://pardehantic.ir/api/ai/internal/jobs/process";
    const token = String(env?.MCP_WORKER_TOKEN || "");
    if (!token) {
      for (const message of batch.messages) message.retry({ delaySeconds: 30 });
      return;
    }
    for (const message of batch.messages) {
      const jobId = message.body && typeof message.body.jobId === "string" ? message.body.jobId : "";
      if (!/^[a-zA-Z0-9_-]{8,64}$/.test(jobId)) {
        console.error("[AI queue] discarded malformed message");
        message.ack();
        continue;
      }
      try {
        const response = await fetch(backendUrl, {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
            "x-queue-attempt": String(message.attempts || 1)
          },
          body: JSON.stringify({ jobId }),
          signal: AbortSignal.timeout(240000)
        });
        if (response.ok) message.ack();
        else if (response.status >= 400 && response.status < 500 && response.status !== 429) {
          console.error("[AI queue] permanent backend rejection", { jobId, status: response.status });
          message.ack();
        } else {
          console.error("[AI queue] backend rejected job", { jobId, status: response.status, attempt: message.attempts || 1 });
          message.retry({ delaySeconds: Math.min(60, Math.max(5, Number(message.attempts || 1) * 5)) });
        }
      } catch (error) {
        console.error("[AI queue] backend request failed", { jobId, message: error instanceof Error ? error.message : "unknown" });
        message.retry({ delaySeconds: Math.min(60, Math.max(5, Number(message.attempts || 1) * 5)) });
      }
    }
  },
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

    if (url.pathname === "/internal/ai-jobs" && request.method === "POST") {
      const expectedToken = String(env?.MCP_WORKER_TOKEN || "");
      if (!expectedToken || request.headers.get("authorization") !== `Bearer ${expectedToken}`) {
        return json({ error: "Unauthorized" }, 401);
      }
      if (!env?.AI_JOBS || typeof env.AI_JOBS.send !== "function") {
        return json({ error: "Queue binding is unavailable" }, 503);
      }
      const raw = await readLimitedBody(request);
      if (raw === null) return json({ error: "Request too large" }, 413);
      let payload;
      try { payload = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400); }
      if (!isRecord(payload) || typeof payload.jobId !== "string" || !/^[a-zA-Z0-9_-]{8,64}$/.test(payload.jobId)) {
        return json({ error: "Invalid jobId" }, 400);
      }
      try {
        await env.AI_JOBS.send({ jobId: payload.jobId });
        return json({ accepted: true, jobId: payload.jobId }, 202);
      } catch (error) {
        console.error("[AI queue] enqueue failed", error instanceof Error ? error.message : "unknown");
        return json({ error: "Queue enqueue failed" }, 503);
      }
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

    const handled = await handleRpc(message, env);
    if (handled.notification || !handled.response) {
      return new Response(null, { status: 202, headers: JSON_HEADERS });
    }

    const version = handled.protocolVersion || request.headers.get("mcp-protocol-version") || PROTOCOL_VERSION;
    return json(handled.response, 200, { "mcp-protocol-version": version });
  }
};

export default worker;
