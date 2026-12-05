import { expect, test, mock } from "bun:test";
import type { Response } from "express";

const captured: Array<Record<string, unknown>> = [];
mock.module("../src/services/diagnosticEvents.js", () => ({
  scrubDiagnosticText: (value: unknown, maxLength: number) =>
    typeof value === "string" ? value.slice(0, maxLength) : null,
  recordDiagnosticEvent: (event: Record<string, unknown>) => {
    captured.push(event);
    return Promise.resolve({ id: "diagnostic-test-event" });
  },
}));

const { sendError } = await import("../src/lib/errors.js");

test("sendError automatically reports internal 500s without request payload fields", () => {
  captured.length = 0;
  const response = {
    req: {
      originalUrl: "/api/catalog/items?token=must-not-be-recorded",
      path: "/api/catalog/items",
      method: "GET",
      get: (name: string) => name.toLowerCase() === "user-agent" ? "test-browser" : undefined,
    },
    headers: {} as Record<string, string>,
    statusCode: 0,
    body: undefined as unknown,
    set(name: string, value: string) {
      this.headers[name] = value;
      return this;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  } as unknown as Response;

  sendError(response, new Error("runtime failure"));

  expect(response.statusCode).toBe(500);
  expect(captured).toHaveLength(1);
  expect(captured[0]).toMatchObject({
    source: "backend",
    kind: "http_error",
    errorType: "Error",
    message: "runtime failure",
    route: "/api/catalog/items?token=must-not-be-recorded",
    method: "GET",
    statusCode: 500,
    userAgent: "test-browser",
  });
  expect(captured[0]).not.toHaveProperty("body");
});
