"use client";

import { useCallback } from "react";
import { useApiError } from "@/hooks/useApiError";
import { useRetry } from "@/hooks/useRetry";
import { request } from "@/api/core";
import { createApiError } from "@/api/retry";
import { type ErrorInfo } from "@/lib/apiError";

/**
 * Hook for making API requests with automatic error handling and retry.
 *
 * Usage:
 *   const { request: requestWithRetry, state, reset } = useApiRequest({ maxRetries: 2 });
 *   const data = await requestWithRetry("/api/products");
 *
 * Returns:
 *   - request: Function that takes path and options and executes with retry
 *   - state: { isRetrying, attempt, lastError }
 *   - reset: Reset retry state
 *   - handleError: Convert any error to ErrorInfo for display
 */
export function useApiRequest(options?: { maxRetries?: number; retryDelayMs?: number }) {
  const { handle, errorInfo } = useApiError({
    showToast: true,
    maxRetries: options?.maxRetries,
  });

  const { execute, state, reset } = useRetry({
    maxRetries: options?.maxRetries ?? 0,
    retryDelayMs: options?.retryDelayMs ?? 1000,
    onRetry: (attempt, err) => {
      // Dispatch retry event for listeners
      window.dispatchEvent(
        new CustomEvent("api:retry", { detail: { attempt, error: err } })
      );
    },
    onExhausted: (err) => {
      // Show final error toast after all retries exhausted
      const apiErr = createApiError(err, "درخواست با خطا مواجه شد.");
      console.error("[API Request exhausted retries]", apiErr);
    },
  });

  const requestWithRetry = useCallback(
    async <T>(path: string, init?: Parameters<typeof request>[1]): Promise<T> => {
      const result = await execute(() => request<T>(path, init));
      if (result === undefined) {
        throw createApiError(state.lastError ?? new Error("Request failed"), "درخواست با خطا مواجه شد.");
      }
      return result as T;
    },
    [execute, state.lastError]
  );

  const handleError = useCallback(
    (err: unknown): ErrorInfo => {
      return handle(err);
    },
    [handle]
  );

  return {
    request: requestWithRetry,
    execute,
    state,
    reset,
    handleError,
    errorInfo,
  };
}