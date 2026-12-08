"use client";

type DiagnosticInput = {
  kind: string;
  errorType?: string;
  message: string;
  stack?: string;
  route?: string;
  method?: string;
  statusCode?: number;
  requestId?: string | null;
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "/api";
const INGEST_PATH = `${API_BASE.replace(/\/$/, "")}/diagnostic/events/ingest`;
let activeFetch: typeof window.fetch | null = null;
let installed = false;

function redact(value: string, maxLength: number): string {
  return value
    .replace(/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^\s"'<>]+/gi, "[DATABASE_URL_REDACTED]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
    .replace(/(["']?(?:authorization|cookie|set-cookie|password|passwd|token|secret|api[_-]?key|access[_-]?token|refresh[_-]?token)["']?\s*[:=]\s*["']?)[^"'\s,;&}]+["']?/gi, "$1[REDACTED]")
    .replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|xox[baprs]-[A-Za-z0-9-]{16,}|AIza[0-9A-Za-z_-]{20,})\b/g, "[REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{8,}\b/g, "[REDACTED]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED]")
    .replace(/(https?:\/\/[^\s"'<>?#]+)\?[^\s"'<>#]*/gi, "$1?[REDACTED]")
    .slice(0, maxLength);
}

function safeRoute(value: string): string {
  try {
    const path = new URL(value, window.location.origin).pathname;
    return path.split("/").map((segment) => {
      let decoded = segment;
      try { decoded = decodeURIComponent(segment); } catch { /* retain encoded segment */ }
      if (decoded.length > 64 || /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(decoded) || /^[A-Za-z0-9_-]{24,}$/.test(decoded) || decoded.includes("@")) return ":redacted";
      return decoded.replace(/[\u0000-\u001f]/g, "");
    }).join("/").slice(0, 512) || "/";
  } catch {
    return "/";
  }
}

function sendDiagnostic(input: DiagnosticInput): void {
  if (typeof window === "undefined") return;
  const fetcher = activeFetch || window.fetch.bind(window);
  const body = {
    kind: input.kind,
    errorType: input.errorType ? redact(input.errorType, 160) : undefined,
    message: redact(input.message || "Unknown browser error", 2_000),
    stack: input.stack ? redact(input.stack, 12_000) : undefined,
    route: safeRoute(input.route || window.location.pathname),
    method: input.method,
    statusCode: input.statusCode,
    requestId: input.requestId ? redact(input.requestId, 128) : undefined,
  };
  try {
    void fetcher(INGEST_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
      credentials: "same-origin",
    }).catch(() => {
      // Telemetry must never create a recursive reporting loop or disrupt the app.
    });
  } catch {
    // Ignore synchronous failures in restricted browser contexts.
  }
}

export function reportDiagnosticError(
  error: unknown,
  kind = "react_error_boundary",
  details?: { componentStack?: string; route?: string },
): void {
  const normalized = error instanceof Error ? error : new Error(String(error));
  sendDiagnostic({
    kind,
    errorType: normalized.name,
    message: normalized.message,
    stack: [normalized.stack, details?.componentStack].filter(Boolean).join("\n"),
    route: details?.route,
  });
}

function apiRequestPath(input: RequestInfo | URL, init?: RequestInit): { path: string; method: string } | null {
  try {
    const url = typeof input === "string" || input instanceof URL
      ? new URL(String(input), window.location.origin)
      : new URL(input.url, window.location.origin);
    const apiPrefix = new URL(API_BASE, window.location.origin).pathname.replace(/\/$/, "");
    if (url.origin !== window.location.origin || !url.pathname.startsWith(`${apiPrefix}/`)) return null;
    if (url.pathname.endsWith("/diagnostic/events/ingest")) return null;
    const requestMethod = typeof input === "object" && "method" in input ? input.method : undefined;
    const method = init?.method || requestMethod || "GET";
    return { path: url.pathname, method: String(method).toUpperCase().slice(0, 10) };
  } catch {
    return null;
  }
}

/** Install once from the root client provider; returns a safe cleanup for Strict Mode. */
export function installDiagnosticReporter(): () => void {
  if (typeof window === "undefined" || installed) return () => undefined;
  installed = true;
  const originalFetch = window.fetch.bind(window);
  activeFetch = originalFetch;

  const onError = (event: ErrorEvent) => {
    if (event.error || event.message) {
      reportDiagnosticError(event.error || event.message, "window_error", { route: window.location.pathname });
    }
  };
  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    reportDiagnosticError(event.reason, "unhandled_rejection", { route: window.location.pathname });
  };

  const wrappedFetch: typeof window.fetch = async (input, init) => {
    const request = apiRequestPath(input, init);
    try {
      const response = await originalFetch(input, init);
      // Convert 401 responses into successful empty responses so that
      // request() in core.ts does not throw ApiError for guest requests.
      // Guest 401s are expected and handled gracefully by callers.
      if (request && response.status === 401) {
        return new Response(JSON.stringify({}), {
          status: 200,
          statusText: "OK",
          headers: { "content-type": "application/json" },
        });
      }
      if (request && response.status >= 500) {
        sendDiagnostic({
          kind: "api_5xx",
          errorType: "ApiResponseError",
          message: `API request failed with HTTP ${response.status}`,
          route: request.path,
          method: request.method,
          statusCode: response.status,
          requestId: response.headers.get("x-request-id"),
        });
      }
      return response;
    } catch (error) {
      if (request && !(error instanceof DOMException && error.name === "AbortError")) {
        const normalized = error instanceof Error ? error : new Error(String(error));
        sendDiagnostic({
          kind: "api_network_error",
          errorType: normalized.name,
          message: normalized.message,
          stack: normalized.stack,
          route: request.path,
          method: request.method,
        });
      }
      throw error;
    }
  };

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onUnhandledRejection);
  window.fetch = wrappedFetch;

  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onUnhandledRejection);
    if (window.fetch === wrappedFetch) window.fetch = originalFetch;
    if (activeFetch === originalFetch) activeFetch = null;
    installed = false;
  };
}
