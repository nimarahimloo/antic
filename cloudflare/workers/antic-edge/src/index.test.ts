import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import handler, {
  cacheKey,
  isPublicCacheable,
  shouldUseKvCache,
} from "./index";

const originalFetch = globalThis.fetch;
const runtime = globalThis as unknown as { caches?: CacheStorage };
const originalCaches = runtime.caches;

beforeEach(() => {
  delete runtime.caches;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalCaches === undefined) delete runtime.caches;
  else runtime.caches = originalCaches;
});

function createKv(failureOptions: { failGet?: boolean; failPut?: boolean } = {}) {
  const values = new Map<string, ArrayBuffer>();
  const calls = { get: 0, put: 0 };
  const optionsSeen: { cacheTtl?: number; expirationTtl?: number } = {};

  const kv = {
    calls,
    optionsSeen,
    async get(key: string, readOptions?: { type?: string; cacheTtl?: number }) {
      calls.get += 1;
      optionsSeen.cacheTtl = readOptions?.cacheTtl;
      if (readOptions?.cacheTtl !== undefined && readOptions.cacheTtl < 30) {
        throw new Error("KV cacheTtl must be at least 60 seconds");
      }
      if (failureOptions.failGet) throw new Error("KV read unavailable");
      const value = values.get(key);
      return value ? value.slice(0) : null;
    },
    async put(key: string, value: ArrayBuffer, writeOptions?: { expirationTtl?: number }) {
      calls.put += 1;
      optionsSeen.expirationTtl = writeOptions?.expirationTtl;
      if (failureOptions.failPut) throw new Error("KV write unavailable");
      if (writeOptions?.expirationTtl !== undefined && writeOptions.expirationTtl < 60) {
        throw new Error("KV expirationTtl must be at least 60 seconds");
      }
      values.set(key, value.slice(0));
    },
  };
  return kv as unknown as KVNamespace & {
    calls: typeof calls;
    optionsSeen: typeof optionsSeen;
  };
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

function createEnv(CACHE_KV?: KVNamespace) {
  return {
    BACKEND_ORIGIN: "https://pardehantic.ir",
    CACHE_KV,
  } as unknown as Parameters<typeof handler.fetch>[1];
}

function installLocalCache() {
  const values = new Map<string, Response>();
  const calls = { match: 0, put: 0 };
  const cache = {
    async match(request: Request) {
      calls.match += 1;
      const response = values.get(request.url);
      return response ? response.clone() : undefined;
    },
    async put(request: Request, response: Response) {
      calls.put += 1;
      values.set(request.url, response.clone());
    },
  };
  runtime.caches = { default: cache } as unknown as CacheStorage;
  return calls;
}

function entityRequest(
  entity: "CurtainCategory" | "CurtainModel" | "Project",
  query = "",
) {
  return new Request(
    `https://pardehantic.ir/api/entities/${entity}${query ? `?${query}` : ""}`,
    { headers: { accept: "application/json" } },
  );
}

describe("antic-edge public entity cache", () => {
  it("allows only anonymous GETs for the exact public entity collection paths", () => {
    const base = "https://pardehantic.ir/api/entities/CurtainCategory";
    expect(isPublicCacheable(new Request(base))).toBe(true);
    expect(isPublicCacheable(new Request("https://pardehantic.ir/api/entities/CurtainModel"))).toBe(true);
    expect(isPublicCacheable(new Request("https://pardehantic.ir/api/entities/Project"))).toBe(true);
    expect(isPublicCacheable(new Request("https://pardehantic.ir/api/entities/User"))).toBe(false);
    expect(isPublicCacheable(new Request(`${base}/123`))).toBe(false);
    expect(isPublicCacheable(new Request(base, { method: "POST" }))).toBe(false);
    expect(isPublicCacheable(new Request(base, { method: "HEAD" }))).toBe(false);
    expect(isPublicCacheable(new Request(base, { headers: { authorization: "Bearer token" } }))).toBe(false);
    expect(isPublicCacheable(new Request(base, { headers: { cookie: "antic_token=session" } }))).toBe(false);
    expect(isPublicCacheable(new Request(base, { headers: { accept: "text/markdown" } }))).toBe(false);
    expect(isPublicCacheable(new Request("https://worker.pardehantic.ir/api/entities/Project"))).toBe(false);
  });

  it("normalizes query order and keeps representation variants separate", () => {
    const a = entityRequest("CurtainCategory", "limit=500&sort_by=order");
    const b = entityRequest("CurtainCategory", "sort_by=order&limit=500");
    const c = new Request(
      "https://pardehantic.ir/api/entities/CurtainCategory?sort_by=order&limit=500",
      { headers: { accept: "application/json", origin: "https://pardehantic.ir" } },
    );
    expect(cacheKey(a)).toBe(cacheKey(b));
    expect(cacheKey(a)).not.toBe(cacheKey(c));
    expect(cacheKey(new Request(`https://pardehantic.ir/api/entities/Project?${"x".repeat(500)}`))).toBeNull();
  });

  it("uses the incoming Route Request to reach the origin without same-zone re-fetch", async () => {
    const request = entityRequest("CurtainCategory");
    let received: Request | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      received = input as Request;
      return Response.json([{ id: "category-1" }]);
    }) as typeof fetch;

    const response = await handler.fetch(request, createEnv(), createContext().ctx);
    expect(received).toBe(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-antic-edge")).toBe("1");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("passes canonical-host preflight requests to the origin", async () => {
    const request = new Request("https://pardehantic.ir/api/entities/Project", {
      method: "OPTIONS",
      headers: { origin: "https://pardehantic.ir" },
    });
    let received: Request | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      received = input as Request;
      return new Response(null, { status: 204 });
    }) as typeof fetch;

    const response = await handler.fetch(request, createEnv(), createContext().ctx);
    expect(received).toBe(request);
    expect(response.status).toBe(204);
  });

  it("rejects entity routes on the edge subdomain for preflight requests too", async () => {
    const response = await handler.fetch(
      new Request("https://worker.pardehantic.ir/api/entities/Project", { method: "OPTIONS" }),
      createEnv(),
      createContext().ctx,
    );
    expect(response.status).toBe(404);
  });

  it("uses KV only for stable, bounded category-list variants", () => {
    expect(shouldUseKvCache(entityRequest("CurtainCategory", "limit=500&sort_by=order"))).toBe(true);
    expect(shouldUseKvCache(entityRequest("CurtainCategory", "limit=500&sort_by=order&catalog_only=true"))).toBe(true);
    expect(shouldUseKvCache(entityRequest("CurtainCategory", "filter=%7B%22active%22%3Atrue%7D"))).toBe(false);
    expect(shouldUseKvCache(entityRequest("CurtainCategory", "limit=100&limit=500"))).toBe(false);
    expect(shouldUseKvCache(entityRequest("CurtainModel", "limit=80"))).toBe(false);
    expect(shouldUseKvCache(entityRequest("Project", "limit=24"))).toBe(false);
  });

  it("serves stable CurtainCategory reads from KV after the first origin response", async () => {
    const kv = createKv();
    const context = createContext();
    let originCalls = 0;
    let firstInput: Request | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      originCalls += 1;
      firstInput = input as Request;
      return Response.json([{ id: "category-1" }]);
    }) as typeof fetch;

    const firstRequest = entityRequest("CurtainCategory", "limit=500&sort_by=order");
    const first = await handler.fetch(firstRequest, createEnv(kv), context.ctx);
    expect(firstInput).toBe(firstRequest);
    expect(first.headers.get("x-antic-cache")).toBe("MISS");
    await context.flush();

    const second = await handler.fetch(
      entityRequest("CurtainCategory", "sort_by=order&limit=500"),
      createEnv(kv),
      context.ctx,
    );
    expect(second.headers.get("x-antic-cache")).toBe("HIT");
    expect(await second.json()).toEqual([{ id: "category-1" }]);
    expect(originCalls).toBe(1);
    expect(kv.calls).toEqual({ get: 2, put: 1 });
    expect(kv.optionsSeen).toEqual({ cacheTtl: 60, expirationTtl: 60 });
  });

  it("uses the Workers Cache API, not KV, for dynamic CurtainModel and Project reads", async () => {
    const kv = createKv();
    const cacheCalls = installLocalCache();
    const context = createContext();
    let originCalls = 0;
    globalThis.fetch = (async () => {
      originCalls += 1;
      return Response.json([{ id: "dynamic-entity" }]);
    }) as typeof fetch;

    for (const entity of ["CurtainModel", "Project"] as const) {
      const first = await handler.fetch(entityRequest(entity, "limit=24"), createEnv(kv), context.ctx);
      expect(first.headers.get("x-antic-cache")).toBe("MISS");
      await context.flush();

      const second = await handler.fetch(entityRequest(entity, "limit=24"), createEnv(kv), context.ctx);
      expect(second.headers.get("x-antic-cache")).toBe("HIT");
    }

    expect(originCalls).toBe(2);
    expect(kv.calls).toEqual({ get: 0, put: 0 });
    expect(cacheCalls.put).toBe(2);
  });

  it("keeps the existing worker-subdomain catalog proxy path working", async () => {
    let target: Request | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      target = input as Request;
      return Response.json({ categories: [] });
    }) as typeof fetch;

    const request = new Request("https://worker.pardehantic.ir/api/catalog/categories?limit=100");
    const response = await handler.fetch(request, createEnv(), createContext().ctx);
    expect(target?.url).toBe("https://pardehantic.ir/api/catalog/categories?limit=100");
    expect(target?.headers.get("x-antic-edge")).toBe("1");
    expect(response.status).toBe(200);
  });

  it("fails closed for all entity-route prefixes on the edge subdomain to prevent route loops", async () => {
    let originCalls = 0;
    globalThis.fetch = (async () => {
      originCalls += 1;
      return Response.json([]);
    }) as typeof fetch;

    for (const path of [
      "/api/entities/Project",
      "/api/entities/Project/123",
      "/api/entities/CurtainCategory/slug/projects",
    ]) {
      const response = await handler.fetch(
        new Request(`https://worker.pardehantic.ir${path}`),
        createEnv(),
        createContext().ctx,
      );
      expect(response.status).toBe(404);
    }
    expect(originCalls).toBe(0);
  });

  it("does not store entity responses larger than the configured body limit", async () => {
    const kv = createKv();
    const cacheCalls = installLocalCache();
    const context = createContext();
    const oversizedBody = new Uint8Array(2 * 1024 * 1024 + 1);
    globalThis.fetch = (async () => new Response(oversizedBody, {
      headers: { "content-type": "application/json" },
    })) as typeof fetch;

    const response = await handler.fetch(
      entityRequest("CurtainCategory"),
      createEnv(kv),
      context.ctx,
    );
    expect(response.status).toBe(200);
    await context.flush();
    expect(cacheCalls.put).toBe(0);
    expect(kv.calls.put).toBe(0);
  });

  it("fails open when KV is unavailable", async () => {
    globalThis.fetch = (async () => Response.json([{ id: "category-1" }])) as typeof fetch;
    const context = createContext();
    const response = await handler.fetch(
      entityRequest("CurtainCategory"),
      createEnv(createKv({ failGet: true, failPut: true })),
      context.ctx,
    );
    expect(response.status).toBe(200);
    await context.flush();
  });

  it("does not cache private, no-store, no-cache, cookie, or unsupported Vary responses", async () => {
    const cases = [
      { headers: { "content-type": "application/json", "cache-control": "private, no-store" } },
      { headers: { "content-type": "application/json", "cache-control": "no-cache" } },
      { headers: { "content-type": "application/json", vary: "accept-language" } },
      { headers: { "content-type": "application/json", "set-cookie": "session=private" } },
    ];
    for (const init of cases) {
      let originCalls = 0;
      globalThis.fetch = (async () => {
        originCalls += 1;
        return new Response(JSON.stringify([{ id: "not-cacheable" }]), init);
      }) as typeof fetch;
      const kv = createKv();
      const context = createContext();
      const request = entityRequest("CurtainCategory");
      const first = await handler.fetch(request, createEnv(kv), context.ctx);
      const second = await handler.fetch(request, createEnv(kv), context.ctx);
      expect(first.headers.get("x-antic-cache")).toBeNull();
      expect(second.headers.get("x-antic-cache")).toBeNull();
      expect(originCalls).toBe(2);
      expect(kv.calls.put).toBe(0);
    }
  });

  it("does not share cached responses for requests carrying credentials", async () => {
    let originCalls = 0;
    globalThis.fetch = (async () => {
      originCalls += 1;
      return Response.json([{ id: "private" }]);
    }) as typeof fetch;

    const kv = createKv();
    const context = createContext();
    const request = new Request("https://pardehantic.ir/api/entities/CurtainCategory", {
      headers: { cookie: "antic_token=private" },
    });
    const first = await handler.fetch(request, createEnv(kv), context.ctx);
    const second = await handler.fetch(request, createEnv(kv), context.ctx);
    expect(first.headers.get("x-antic-cache")).toBeNull();
    expect(second.headers.get("x-antic-cache")).toBeNull();
    expect(originCalls).toBe(2);
    expect(kv.calls).toEqual({ get: 0, put: 0 });
  });
});

    expect(shouldUseKvCache(entityRequest("CurtainCategory", "limit=500&sort_by=order"))).toBe(true);
    expect(shouldUseKvCache(entityRequest("CurtainCategory", "limit=500&sort_by=order&catalog_only=true"))).toBe(true);
    expect(shouldUseKvCache(entityRequest("CurtainCategory", "filter=%7B%22active%22%3Atrue%7D"))).toBe(false);
    expect(shouldUseKvCache(entityRequest("CurtainCategory", "limit=100&limit=500"))).toBe(false);
    expect(shouldUseKvCache(entityRequest("CurtainModel", "limit=80"))).toBe(false);
    expect(shouldUseKvCache(entityRequest("Project", "limit=24"))).toBe(false);
  });

  it("serves stable CurtainCategory reads from KV after the first origin response", async () => {
    const kv = createKv();
    const context = createContext();
    let originCalls = 0;
    let firstInput: Request | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      originCalls += 1;
      firstInput = input as Request;
      return Response.json([{ id: "category-1" }]);
    }) as typeof fetch;

    const firstRequest = entityRequest("CurtainCategory", "limit=500&sort_by=order");
    const first = await handler.fetch(firstRequest, createEnv(kv), context.ctx);
    expect(firstInput).toBe(firstRequest);
    expect(first.headers.get("x-antic-cache")).toBe("MISS");
    await context.flush();

    const second = await handler.fetch(
      entityRequest("CurtainCategory", "sort_by=order&limit=500"),
      createEnv(kv),
      context.ctx,
    );
    expect(second.headers.get("x-antic-cache")).toBe("HIT");
    expect(await second.json()).toEqual([{ id: "category-1" }]);
    expect(originCalls).toBe(1);
    expect(kv.calls).toEqual({ get: 2, put: 1 });
    expect(kv.optionsSeen).toEqual({ cacheTtl: 60, expirationTtl: 60 });
  });

  it("uses the Workers Cache API, not KV, for dynamic CurtainModel and Project reads", async () => {
    const kv = createKv();
    const cacheCalls = installLocalCache();
    const context = createContext();
    let originCalls = 0;
    globalThis.fetch = (async () => {
      originCalls += 1;
      return Response.json([{ id: "dynamic-entity" }]);
    }) as typeof fetch;

    for (const entity of ["CurtainModel", "Project"] as const) {
      const first = await handler.fetch(entityRequest(entity, "limit=24"), createEnv(kv), context.ctx);
      expect(first.headers.get("x-antic-cache")).toBe("MISS");
      await context.flush();

      const second = await handler.fetch(entityRequest(entity, "limit=24"), createEnv(kv), context.ctx);
      expect(second.headers.get("x-antic-cache")).toBe("HIT");
    }

    expect(originCalls).toBe(2);
    expect(kv.calls).toEqual({ get: 0, put: 0 });
    expect(cacheCalls.put).toBe(2);
  });

  it("keeps the existing worker-subdomain catalog proxy path working", async () => {
    let target: Request | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      target = input as Request;
      return Response.json({ categories: [] });
    }) as typeof fetch;

    const request = new Request("https://worker.pardehantic.ir/api/catalog/categories?limit=100");
    const response = await handler.fetch(request, createEnv(), createContext().ctx);
    expect(target?.url).toBe("https://pardehantic.ir/api/catalog/categories?limit=100");
    expect(target?.headers.get("x-antic-edge")).toBe("1");
    expect(response.status).toBe(200);
  });

  it("fails closed for all entity-route prefixes on the edge subdomain to prevent route loops", async () => {
    let originCalls = 0;
    globalThis.fetch = (async () => {
      originCalls += 1;
      return Response.json([]);
    }) as typeof fetch;

    for (const path of [
      "/api/entities/Project",
      "/api/entities/Project/123",
      "/api/entities/CurtainCategory/slug/projects",
    ]) {
      const response = await handler.fetch(
        new Request(`https://worker.pardehantic.ir${path}`),
        createEnv(),
        createContext().ctx,
      );
      expect(response.status).toBe(404);
    }
    expect(originCalls).toBe(0);
  });

  it("does not store entity responses larger than the configured body limit", async () => {
    const kv = createKv();
    const cacheCalls = installLocalCache();
    const context = createContext();
    const oversizedBody = new Uint8Array(2 * 1024 * 1024 + 1);
    globalThis.fetch = (async () => new Response(oversizedBody, {
      headers: { "content-type": "application/json" },
    })) as typeof fetch;

    const response = await handler.fetch(
      entityRequest("CurtainCategory"),
      createEnv(kv),
      context.ctx,
    );
    expect(response.status).toBe(200);
    await context.flush();
    expect(cacheCalls.put).toBe(0);
    expect(kv.calls.put).toBe(0);
  });

  it("fails open when KV is unavailable", async () => {
    globalThis.fetch = (async () => Response.json([{ id: "category-1" }])) as typeof fetch;
    const context = createContext();
    const response = await handler.fetch(
      entityRequest("CurtainCategory"),
      createEnv(createKv({ failGet: true, failPut: true })),
      context.ctx,
    );
    expect(response.status).toBe(200);
    await context.flush();
  });

  it("does not cache private, no-store, no-cache, cookie, or unsupported Vary responses", async () => {
    const cases = [
      { headers: { "content-type": "application/json", "cache-control": "private, no-store" } },
      { headers: { "content-type": "application/json", "cache-control": "no-cache" } },
      { headers: { "content-type": "application/json", vary: "accept-language" } },
      { headers: { "content-type": "application/json", "set-cookie": "session=private" } },
    ];
    for (const init of cases) {
      let originCalls = 0;
      globalThis.fetch = (async () => {
        originCalls += 1;
        return new Response(JSON.stringify([{ id: "not-cacheable" }]), init);
      }) as typeof fetch;
      const kv = createKv();
      const context = createContext();
      const request = entityRequest("CurtainCategory");
      const first = await handler.fetch(request, createEnv(kv), context.ctx);
      const second = await handler.fetch(request, createEnv(kv), context.ctx);
      expect(first.headers.get("x-antic-cache")).toBeNull();
      expect(second.headers.get("x-antic-cache")).toBeNull();
      expect(originCalls).toBe(2);
      expect(kv.calls.put).toBe(0);
    }
  });

  it("does not share cached responses for requests carrying credentials", async () => {
    let originCalls = 0;
    globalThis.fetch = (async () => {
      originCalls += 1;
      return Response.json([{ id: "private" }]);
    }) as typeof fetch;

    const kv = createKv();
    const context = createContext();
    const request = new Request("https://pardehantic.ir/api/entities/CurtainCategory", {
      headers: { cookie: "antic_token=private" },
    });
    const first = await handler.fetch(request, createEnv(kv), context.ctx);
    const second = await handler.fetch(request, createEnv(kv), context.ctx);
    expect(first.headers.get("x-antic-cache")).toBeNull();
    expect(second.headers.get("x-antic-cache")).toBeNull();
    expect(originCalls).toBe(2);
    expect(kv.calls).toEqual({ get: 0, put: 0 });
  });
});
