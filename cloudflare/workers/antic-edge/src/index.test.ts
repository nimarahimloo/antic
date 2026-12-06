import { afterEach, describe, expect, it } from "bun:test";
import handler, { cacheKey, isPublicCacheable } from "./index";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function createKv(options: { failGet?: boolean; failPut?: boolean } = {}) {
  const values = new Map<string, ArrayBuffer>();
  return {
    async get(key: string) {
      if (options.failGet) throw new Error("KV read unavailable");
      return values.get(key) ?? null;
    },
    async put(key: string, value: ArrayBuffer) {
      if (options.failPut) throw new Error("KV write unavailable");
      values.set(key, value.slice(0));
    },
  } as unknown as KVNamespace;
}

function createContext() {
  const pending: Promise<unknown>[] = [];
  const ctx = {
    waitUntil(promise: Promise<unknown>) {
      pending.push(Promise.resolve(promise));
    },
  } as unknown as ExecutionContext;
  return {
    ctx,
    async flush() {
      await Promise.all(pending);
      pending.length = 0;
    },
  };
}

function createEnv(CACHE_KV: KVNamespace) {
  return {
    BACKEND_ORIGIN: "https://api-origin.pardehantic.ir",
    CACHE_KV,
  } as unknown as Parameters<typeof handler.fetch>[1];
}

describe("antic-edge public entity cache", () => {
  it("only allows anonymous GETs for the public entity allowlist", () => {
    const base = "https://pardehantic.ir/api/entities/CurtainCategory";
    expect(isPublicCacheable(new Request(base))).toBe(true);
    expect(isPublicCacheable(new Request("https://pardehantic.ir/api/entities/CurtainModel"))).toBe(true);
    expect(isPublicCacheable(new Request("https://pardehantic.ir/api/entities/Project"))).toBe(true);
    expect(isPublicCacheable(new Request("https://pardehantic.ir/api/entities/User"))).toBe(false);
    expect(isPublicCacheable(new Request(base, { method: "POST" }))).toBe(false);
    expect(isPublicCacheable(new Request(base, { headers: { authorization: "Bearer token" } }))).toBe(false);
    expect(isPublicCacheable(new Request(base, { headers: { cookie: "antic_token=session" } }))).toBe(false);
    expect(isPublicCacheable(new Request(base, { headers: { accept: "text/markdown" } }))).toBe(false);
  });

  it("normalizes query parameter order without mixing Accept or Origin variants", () => {
    const a = new Request("https://pardehantic.ir/api/entities/CurtainCategory?limit=200&sort_by=order", {
      headers: { accept: "application/json" },
    });
    const b = new Request("https://pardehantic.ir/api/entities/CurtainCategory?sort_by=order&limit=200", {
      headers: { accept: "application/json" },
    });
    const c = new Request("https://pardehantic.ir/api/entities/CurtainCategory?sort_by=order&limit=200", {
      headers: { accept: "application/json", origin: "https://pardehantic.ir" },
    });
    expect(cacheKey(a)).toBe(cacheKey(b));
    expect(cacheKey(a)).not.toBe(cacheKey(c));
  });

  it("serves the second anonymous entity read from KV", async () => {
    let originCalls = 0;
    globalThis.fetch = (async () => {
      originCalls += 1;
      return new Response(JSON.stringify([{ id: "category-1" }]), {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8" },
      });
    }) as typeof fetch;

    const env = createEnv(createKv());
    const context = createContext();
    const request = new Request("https://pardehantic.ir/api/entities/CurtainCategory?limit=200", {
      headers: { accept: "application/json" },
    });

    const first = await handler.fetch(request, env, context.ctx);
    expect(first.status).toBe(200);
    expect(first.headers.get("x-antic-cache")).toBe("MISS");
    await context.flush();

    const second = await handler.fetch(request, env, context.ctx);
    expect(second.status).toBe(200);
    expect(second.headers.get("x-antic-cache")).toBe("HIT");
    expect(await second.json()).toEqual([{ id: "category-1" }]);
    expect(originCalls).toBe(1);
  });

  it("fails open when KV is unavailable", async () => {
    globalThis.fetch = (async () => new Response(JSON.stringify([{ id: "category-1" }]), {
      status: 200,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;

    const env = createEnv(createKv({ failGet: true, failPut: true }));
    const context = createContext();
    const response = await handler.fetch(
      new Request("https://pardehantic.ir/api/entities/CurtainCategory"),
      env,
      context.ctx,
    );

    expect(response.status).toBe(200);
    await context.flush();
  });

  it("does not cache private or no-store origin responses", async () => {
    let originCalls = 0;
    globalThis.fetch = (async () => {
      originCalls += 1;
      return new Response(JSON.stringify([{ id: "private" }]), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "cache-control": "private, no-store",
        },
      });
    }) as typeof fetch;

    const env = createEnv(createKv());
    const context = createContext();
    const request = new Request("https://pardehantic.ir/api/entities/CurtainCategory");

    const first = await handler.fetch(request, env, context.ctx);
    const second = await handler.fetch(request, env, context.ctx);
    expect(first.headers.get("x-antic-cache")).toBeNull();
    expect(second.headers.get("x-antic-cache")).toBeNull();
    expect(originCalls).toBe(2);
  });
});
