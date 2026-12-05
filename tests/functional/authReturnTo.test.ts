import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { canonicalizeReturnTo } from "../../src/lib/authReturnTo.ts";

const originalWindow = globalThis.window;
Object.defineProperty(globalThis, "window", {
  configurable: true,
  value: { location: { origin: "https://antic.example" } },
});
after(() => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: originalWindow,
  });
});

describe("canonicalizeReturnTo", () => {
  it("preserves safe same-origin paths and query strings", () => {
    assert.equal(canonicalizeReturnTo("/account/profile?tab=details"), "/account/profile?tab=details");
  });

  it("removes sensitive auth parameters from the destination", () => {
    assert.equal(
      canonicalizeReturnTo("/account?tab=profile&access_token=secret&app_id=client"),
      "/account?tab=profile",
    );
  });

  it("falls back for external and protocol-relative destinations", () => {
    assert.equal(canonicalizeReturnTo("https://evil.example/"), "/");
    assert.equal(canonicalizeReturnTo("//evil.example/"), "/");
  });

  it("rejects paths that normalize into protocol-relative URLs", () => {
    assert.equal(canonicalizeReturnTo("/.//evil.example/"), "/");
  });
});
