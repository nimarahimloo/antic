import { API_BASE, AUTH_EVENT } from "./constants";
import { clearToken, getToken } from "./token";
import { ApiError, RequestOptions } from "./types";

/**
 * Generates a W3C Trace Context compatible traceparent header value.
 * Format: 00-{trace_id}-{span_id}-{trace_flags}
 * trace_id: 32 hex chars, span_id: 16 hex chars, trace_flags: 2 hex chars (01 = sampled)
 */
function generateTraceparent(): string {
  const traceId = crypto.randomUUID().replace(/-/g, "").substring(0, 32);
  const spanId = crypto.randomUUID().replace(/-/g, "").substring(0, 16);
  return `00-${traceId}-${spanId}-01`;
}

function withApiTrailingSlash(path: string): string {
  const queryStart = path.search(/[?#]/);
  const pathname = queryStart === -1 ? path : path.slice(0, queryStart);
  const suffix = queryStart === -1 ? "" : path.slice(queryStart);

  if (!pathname || pathname.endsWith("/")) return path;
  return `${pathname}/${suffix}`;
}

/**
 * Perform a fetch request and normalise the result.
 */
async function request<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  // Propagate W3C Trace Context to backend for distributed tracing
  headers["traceparent"] = generateTraceparent();

  const shouldAuth = options.auth ?? true;
  if (shouldAuth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${withApiTrailingSlash(path)}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: "include",
      signal: options.signal,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError("شبکه در دسترس نیست. لطفاً اتصال اینترنت را بررسی کنید.", {
      status: 0,
      data: null,
      isNetworkError: true,
    });
  }

  if (res.status === 204) return undefined as T;

  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    let message: string;
    if (
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof (data as Record<string, unknown>).error === "string"
    ) {
      message = (data as Record<string, unknown>).error as string;
    } else {
      message = `HTTP ${res.status}`;
    }

    if (res.status === 401) {
      clearToken();
      // Guest requests (no session) should degrade gracefully instead of
      // throwing an unhandled ApiError that crashes the page.
      if (!options.suppressAuthEvent && typeof window !== "undefined") {
        window.dispatchEvent(new Event(AUTH_EVENT));
      }
      return null as T;
    }

    throw new ApiError(message, {
      status: res.status,
      data,
      requestId: (data as Record<string, unknown>)?.requestId as string | undefined,
    });
  }

  return data as T;
}

export { request };
