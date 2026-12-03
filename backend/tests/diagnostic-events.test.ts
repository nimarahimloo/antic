import { describe, expect, test } from "bun:test";
import { sanitizeDiagnosticEvent, scrubDiagnosticText } from "../src/services/diagnosticEvents.js";

describe("diagnostic event sanitization", () => {
  test("redacts credentials, bearer tokens, JWTs, email addresses, and URL query strings", () => {
    const jwt = "eyJabcdefghijk.eyJabcdefghijk.abcdefghijklm";
    const text = scrubDiagnosticText(
      `authorization=super-secret Bearer top-secret ${jwt} owner@example.com https://example.test/api?token=private`,
      4_000,
    );

    expect(text).not.toContain("super-secret");
    expect(text).not.toContain("top-secret");
    expect(text).not.toContain(jwt);
    expect(text).not.toContain("owner@example.com");
    expect(text).not.toContain("token=private");
    expect(text).toContain("[REDACTED]");
  });

  test("drops query parameters and redacts high-entropy route segments", () => {
    const event = sanitizeDiagnosticEvent({
      source: "frontend",
      kind: "api_5xx",
      message: "Internal API failure",
      route: "/admin/مدل‌ها/abcdefghijklmnopqrstuvwx?token=private",
    });

    expect(event?.route).toBe("/admin/مدل‌ها/:redacted");
    expect(event?.route).not.toContain("private");
  });

  test("produces the same fingerprint for equivalent failures despite changing request metadata", () => {
    const first = sanitizeDiagnosticEvent({
      source: "backend",
      kind: "http_error",
      errorType: "Error",
      message: "Request failed with Bearer alpha-secret",
      stack: "Error: failure\n at handler (https://example.test/api?token=alpha)",
      route: "/api/items/123?session=alpha",
      method: "get",
      statusCode: 500,
      requestId: "request-one",
      userAgent: "browser one",
    });
    const second = sanitizeDiagnosticEvent({
      source: "backend",
      kind: "http_error",
      errorType: "Error",
      message: "Request failed with Bearer beta-secret",
      stack: "Error: failure\n at handler (https://example.test/api?token=beta)",
      route: "/api/items/123?session=beta",
      method: "GET",
      statusCode: 500,
      requestId: "request-two",
      userAgent: "browser two",
    });

    expect(first?.fingerprint).toBe(second?.fingerprint);
    expect(first?.requestId).toBe("request-one");
    expect(second?.requestId).toBe("request-two");
  });

  test("keeps different error messages in separate fingerprints", () => {
    const first = sanitizeDiagnosticEvent({ source: "frontend", kind: "window_error", message: "First failure" });
    const second = sanitizeDiagnosticEvent({ source: "frontend", kind: "window_error", message: "Second failure" });
    expect(first?.fingerprint).not.toBe(second?.fingerprint);
  });
});
