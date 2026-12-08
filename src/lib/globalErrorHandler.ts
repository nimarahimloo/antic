/**
 * Global error handlers for the frontend.
 * Call `installGlobalErrorHandlers()` once in your app root layout or main entry.
 *
 * Handles:
 * - window.onerror (uncaught JS errors)
 * - window.onunhandledrejection (unhandled promise rejections)
 * - React error boundary retry events
 *
 * Logs to console and optionally reports to an endpoint.
 */

export interface GlobalErrorHandlerOptions {
  /** Additional context to attach to every error report */
  context?: Record<string, string | number | boolean>;
  /** Callback when an error is captured */
  onError?: (error: Error, context: Record<string, unknown>) => void;
  /** Whether to log errors to console */
  logToConsole?: boolean;
}

let installed = false;

/**
 * Install global error handlers. Safe to call multiple times (idempotent).
 */
export function installGlobalErrorHandlers(options: GlobalErrorHandlerOptions = {}): void {
  if (installed) return;
  installed = true;

  const {
    context = {},
    onError,
    logToConsole = true,
  } = options;

  const capture = (error: Error, extra?: Record<string, unknown>): void => {
    const payload = { ...context, ...extra };

    if (logToConsole) {
      console.error("[Global Error]", error, payload);
    }

    onError?.(error, payload);

    // Attempt to report to an error endpoint if configured
    const reportUrl = (window as unknown as { __ERROR_REPORT_URL__?: string }).__ERROR_REPORT_URL__;
    if (reportUrl) {
      try {
        void fetch(reportUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: error.message,
            stack: error.stack,
            context: payload,
            timestamp: new Date().toISOString(),
            url: window.location.href,
            userAgent: navigator.userAgent,
          }),
          keepalive: true,
        });
      } catch {
        // Ignore reporting failures
      }
    }
  };

  // Uncaught JavaScript errors
  window.addEventListener("error", (event: ErrorEvent) => {
    capture(new Error(event.message), {
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      source: "window.onerror",
    });
  });

  // Unhandled promise rejections
  window.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    if (reason instanceof Error) {
      capture(reason, { source: "unhandledrejection" });
    } else if (typeof reason === "string") {
      capture(new Error(reason), { source: "unhandledrejection" });
    } else {
      capture(new Error(String(reason)), { source: "unhandledrejection" });
    }
  });

  // React Error Boundary retry events
  window.addEventListener("errorboundary:retry", () => {
    // No-op: allows components to listen and refresh data
  });
}