import { afterEach, describe, expect, test } from "bun:test";
import {
  isCloudflareWebSearchEnabled,
  performCloudflareWebSearch,
} from "../src/services/cloudflareWebSearch.js";

const ENV_KEYS = [
  "AI_ENABLE_WEB_SEARCH",
  "CLOUDFLARE_ACCOUNT_ID",
  "CLOUDFLARE_WEB_SEARCH_API_TOKEN",
  "CLOUDFLARE_WEB_SEARCH_GATEWAY_ID",
  "CLOUDFLARE_WEB_SEARCH_PROVIDER",
  "CLOUDFLARE_WEB_SEARCH_BYOK_ALIAS",
  "AI_WEB_SEARCH_DAILY_LIMIT",
  "AI_WEB_SEARCH_MAX_RESULTS",
  "AI_WEB_SEARCH_TIMEOUT_MS",
] as const;

const originalEnv = new Map(ENV_KEYS.map((key) => [key, process.env[key]]));

function configure() {
  process.env.AI_ENABLE_WEB_SEARCH = "true";
  process.env.CLOUDFLARE_ACCOUNT_ID = "test-account";
  process.env.CLOUDFLARE_WEB_SEARCH_API_TOKEN = "test-token";
  process.env.CLOUDFLARE_WEB_SEARCH_GATEWAY_ID = "research";
  process.env.CLOUDFLARE_WEB_SEARCH_PROVIDER = "exa";
  process.env.CLOUDFLARE_WEB_SEARCH_BYOK_ALIAS = "antic-search";
  process.env.AI_WEB_SEARCH_DAILY_LIMIT = "10";
  process.env.AI_WEB_SEARCH_MAX_RESULTS = "3";
  process.env.AI_WEB_SEARCH_TIMEOUT_MS = "5000";
}

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = originalEnv.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("Cloudflare Web Search", () => {
  test("is opt-in and disabled unless explicitly enabled", () => {
    delete process.env.AI_ENABLE_WEB_SEARCH;
    expect(isCloudflareWebSearchEnabled()).toBe(false);
    process.env.AI_ENABLE_WEB_SEARCH = "true";
    expect(isCloudflareWebSearchEnabled()).toBe(true);
  });

  test("calls the official REST endpoint with a mandatory BYOK alias", async () => {
    configure();
    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;

    const result = await performCloudflareWebSearch(
      { query: "Cloudflare Workers AI latest", limit: 9 },
      async (input, init) => {
        capturedUrl = String(input);
        capturedInit = init;
        return new Response(JSON.stringify({
          items: [
            { title: "Official docs", url: "https://developers.cloudflare.com/workers-ai/", description: "Docs" },
            { title: "Unsafe URL", url: "http://example.com", description: "Must be dropped" },
          ],
          metadata: { requestId: "request-123", latencyMs: 42 },
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      },
    );

    expect(capturedUrl).toBe(
      "https://api.cloudflare.com/client/v4/accounts/test-account/ai/websearch/",
    );
    expect((capturedInit?.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
    const body = JSON.parse(String(capturedInit?.body));
    expect(body.provider).toBe("exa");
    expect(body.limit).toBe(3);
    expect(body.byokAlias).toBe("antic-search");
    expect(body.options.gateway.id).toBe("research");
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.url).toBe("https://developers.cloudflare.com/workers-ai/");
    expect(result.metadata.requestId).toBe("request-123");
  });

  test("fails closed when BYOK alias is missing and does not call the API", async () => {
    configure();
    delete process.env.CLOUDFLARE_WEB_SEARCH_BYOK_ALIAS;
    let called = false;
    await expect(
      performCloudflareWebSearch({ query: "test" }, async () => {
        called = true;
        return new Response("{}", { status: 200 });
      }),
    ).rejects.toThrow("BYOK Alias");
    expect(called).toBe(false);
  });

  test("rejects empty or oversized queries before calling the API", async () => {
    configure();
    let called = false;
    const fakeFetch: typeof fetch = async () => {
      called = true;
      return new Response("{}", { status: 200 });
    };
    await expect(performCloudflareWebSearch({ query: "  " }, fakeFetch)).rejects.toThrow();
    await expect(performCloudflareWebSearch({ query: "x".repeat(1025) }, fakeFetch)).rejects.toThrow();
    expect(called).toBe(false);
  });
});
