import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("proxies public API requests directly to the canonical origin", async () => {
  let captured;
  globalThis.fetch = async (input) => {
    captured = input;
    return Response.json({ ok: true });
  };

  const response = await worker.fetch(
    new Request("https://api-origin.pardehantic.ir/api/catalog/categories?limit=12"),
    { ORIGIN_URL: "https://pardehantic.ir" },
  );

  assert.equal(response.status, 200);
  assert.equal(captured.url, "https://pardehantic.ir/api/catalog/categories?limit=12");
  assert.equal(response.headers.get("x-worker-proxy"), "antic-api-origin");
  assert.deepEqual(await response.json(), { ok: true });
});

test("preserves authentication cookies and adds trusted forwarding headers", async () => {
  let captured;
  globalThis.fetch = async (input) => {
    captured = input;
    return Response.json({ ok: true });
  };

  await worker.fetch(
    new Request("https://api-origin.pardehantic.ir/api/account/profile", {
      headers: {
        cookie: "session=abc",
        authorization: "Bearer token",
        "cf-connecting-ip": "203.0.113.10",
      },
    }),
    { ORIGIN_URL: "https://pardehantic.ir" },
  );

  assert.equal(captured.headers.get("cookie"), "session=abc");
  assert.equal(captured.headers.get("authorization"), "Bearer token");
  assert.equal(captured.headers.get("x-forwarded-host"), "api-origin.pardehantic.ir");
  assert.equal(captured.headers.get("x-forwarded-proto"), "https");
  assert.equal(captured.headers.get("x-forwarded-for"), "203.0.113.10");
});

test("supports credentialed CORS only for the site's own origins", async () => {
  globalThis.fetch = async () => Response.json({ ok: true });

  const allowed = await worker.fetch(
    new Request("https://api-origin.pardehantic.ir/api/account/profile", {
      headers: { origin: "https://pardehantic.ir" },
    }),
    { ORIGIN_URL: "https://pardehantic.ir" },
  );
  assert.equal(allowed.headers.get("access-control-allow-origin"), "https://pardehantic.ir");
  assert.equal(allowed.headers.get("access-control-allow-credentials"), "true");

  const denied = await worker.fetch(
    new Request("https://api-origin.pardehantic.ir/api/account/profile", {
      headers: { origin: "https://untrusted.example" },
    }),
    { ORIGIN_URL: "https://pardehantic.ir" },
  );
  assert.equal(denied.headers.get("access-control-allow-origin"), null);
});

test("preflight permits only the configured site origins", async () => {
  const response = await worker.fetch(
    new Request("https://api-origin.pardehantic.ir/api/account/profile", {
      method: "OPTIONS",
      headers: {
        origin: "https://pardehantic.ir",
        "access-control-request-method": "POST",
      },
    }),
    { ORIGIN_URL: "https://pardehantic.ir" },
  );
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-credentials"), "true");
  assert.match(response.headers.get("access-control-allow-methods"), /POST/);
});

test("fails closed when the configured origin points back to the Worker", async () => {
  const response = await worker.fetch(
    new Request("https://api-origin.pardehantic.ir/api/health"),
    { ORIGIN_URL: "https://api-origin.pardehantic.ir" },
  );
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
});
