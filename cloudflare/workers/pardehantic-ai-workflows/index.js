import { WorkflowEntrypoint } from "cloudflare:workers";
import { NonRetryableError } from "cloudflare:workflows";

const MCP_ENDPOINT = "https://mcp.pardehantic.ir/mcp";
const RETRIES = { limit: 3, delay: "5 seconds", backoff: "exponential" };
const REFRESHABLE_TOOLS = new Set(["list_categories", "list_projects"]);

async function verifyMcpHealth() {
  const response = await fetch("https://mcp.pardehantic.ir/health", {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`MCP health returned HTTP ${response.status}`);
  const health = await response.json();
  if (health?.status !== "ok") throw new Error("MCP health check returned an unhealthy response");
  return { status: health.status, protocolVersion: health.protocolVersion };
}

async function callCatalogTool(toolName) {
  if (!REFRESHABLE_TOOLS.has(toolName)) {
    throw new NonRetryableError(`Catalog refresh is not allowed for ${toolName}`);
  }

  const response = await fetch(MCP_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "mcp-protocol-version": "2025-06-18",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: `catalog-refresh-${toolName}`,
      method: "tools/call",
      params: { name: toolName, arguments: {} },
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    if (response.status >= 400 && response.status < 500) {
      throw new NonRetryableError(`MCP transport rejected ${toolName} with HTTP ${response.status}`);
    }
    throw new Error(`MCP transport returned HTTP ${response.status} for ${toolName}`);
  }

  const rpc = await response.json();
  if (rpc?.error) {
    throw new NonRetryableError(`MCP protocol error for ${toolName}: ${rpc.error.message || "unknown error"}`);
  }

  const text = rpc?.result?.content?.find((part) => part.type === "text")?.text;
  if (typeof text !== "string") {
    throw new Error(`MCP tool ${toolName} returned no text content`);
  }

  let content;
  try {
    content = JSON.parse(text);
  } catch {
    throw new Error(`MCP tool ${toolName} returned invalid JSON content`);
  }
  if (rpc?.result?.isError || (content && typeof content === "object" && content.error)) {
    const status = Number(content?.status || 0);
    const message = `MCP backend rejected ${toolName}${status ? ` (HTTP ${status})` : ""}`;
    if ([400, 401, 403, 404].includes(status)) throw new NonRetryableError(message);
    throw new Error(message);
  }

  return {
    itemCount: Array.isArray(content) ? content.length : null,
    refreshedAt: new Date().toISOString(),
  };
}

export class CatalogRefreshWorkflow extends WorkflowEntrypoint {
  async run(event, step) {
    const health = await step.do(
      "verify-mcp-health",
      { retries: RETRIES, timeout: "15 seconds" },
      async () => verifyMcpHealth(),
    );

    const categories = await step.do(
      "refresh-categories",
      { retries: RETRIES, timeout: "30 seconds" },
      async () => callCatalogTool("list_categories"),
    );

    const projects = await step.do(
      "refresh-projects",
      { retries: RETRIES, timeout: "30 seconds" },
      async () => callCatalogTool("list_projects"),
    );

    return {
      workflow: "pardehantic-catalog-refresh",
      trigger: event.payload?.trigger || "scheduled",
      health,
      categories,
      projects,
      cacheTtlSeconds: 1200,
    };
  }
}

const worker = {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return Response.json({
        status: "ok",
        service: "pardehantic-ai-workflows",
        workflows: ["pardehantic-catalog-refresh"],
        schedule: "*/15 * * * *",
      }, { headers: { "cache-control": "no-store" } });
    }
    return new Response("Not Found", { status: 404, headers: { "cache-control": "no-store" } });
  },

  async scheduled(controller, env) {
    if (!env.CATALOG_REFRESH) {
      throw new Error("CATALOG_REFRESH Workflow binding is not configured");
    }
    const instance = await env.CATALOG_REFRESH.create({
      id: `catalog-refresh-${controller.scheduledTime}`,
      params: {
        trigger: "scheduled",
        cron: controller.cron,
        scheduledTime: controller.scheduledTime,
      },
    });
    console.info("Catalog refresh Workflow started", {
      instanceId: instance.id,
      cron: controller.cron,
      scheduledTime: controller.scheduledTime,
    });
  },
};

export default worker;
