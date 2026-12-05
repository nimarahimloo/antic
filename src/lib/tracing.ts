/**
 * Cloudflare Agent Tracing Utility
 *
 * Provides helpers for creating custom spans and propagating trace context
 * across the Next.js frontend and backend API calls.
 *
 * Cloudflare Workers automatically enables distributed tracing via W3C Trace Context.
 * Trace headers (traceparent, tracestate) are automatically propagated through:
 * - fetch() calls to external services
 * - Service bindings
 * - RPC calls
 * - Durable Objects
 * - Storage operations (R2, D1, KV)
 *
 * Reference: https://developers.cloudflare.com/workers/observability/tracing/
 */

import { NextRequest } from "next/server";

/**
 * Extracts trace context headers from an incoming request.
 * Useful for logging and propagating trace IDs to downstream services.
 */
export function extractTraceContext(request: NextRequest): {
  traceparent?: string;
  tracestate?: string;
} {
  const traceparent = request.headers.get("traceparent");
  const tracestate = request.headers.get("tracestate");

  return {
    ...(traceparent ? { traceparent } : {}),
    ...(tracestate ? { tracestate } : {}),
  };
}

/**
 * Creates a trace context init object for fetch() calls.
 * Cloudflare Workers automatically propagates trace context through fetch(),
 * but this helper ensures headers are explicitly set for downstream services
 * that may not be on Cloudflare (e.g., the Express backend on the VPS).
 */
export function createTraceInit(request: NextRequest): RequestInit {
  const { traceparent, tracestate } = extractTraceContext(request);

  const headers: Record<string, string> = {};
  if (traceparent) headers["traceparent"] = traceparent;
  if (tracestate) headers["tracestate"] = tracestate;

  return { headers };
}

/**
 * Logs a request with trace context for correlation across services.
 * Use this in API route handlers to correlate frontend and backend traces.
 */
export function logTracedRequest(
  method: string,
  path: string,
  traceContext: { traceparent?: string; tracestate?: string },
  extra?: Record<string, unknown>
) {
  const logEntry = {
    level: "info",
    message: `${method} ${path}`,
    timestamp: new Date().toISOString(),
    traceContext,
    ...extra,
  };

  // In production, this would be sent to a logging service.
  // Cloudflare Workers traces are viewed in the Cloudflare Dashboard → Workers → Observability → Traces
  console.log(JSON.stringify(logEntry));
}

/**
 * Creates a span name following the convention: [HTTP_METHOD] [ROUTE_PATH]
 * Example: GET /api/entities/CurtainCategory
 */
export function spanName(method: string, path: string): string {
  return `${method} ${path}`;
}