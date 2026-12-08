/**
 * API request middleware with automatic retry for transient errors.
 * Wrap the `request` function from `@/api/core` to add retry logic.
 */

import { request } from "@/api/core";
import { isApiError, ApiError } from "@/api/types";

interface RetryRequestOptions {
  maxRetries?: number;
  retryDelayMs?: number;
  retryableStatuses?: number[];
  retryableCodes?: string[];
  onRetry?: (attempt: number, error: unknown) => void;
}

const DEFAULT_RETRYABLE_STATUSES = [408, 429, 500, 502, 503, 504];
const DEFAULT_RETRYABLE_CODES = [
  "NETWORK_ERROR",
  "EXTERNAL_SERVICE_ERROR",
  "DATABASE_ERROR",
  "INTERNAL_ERROR",
];

/**
 * Create a retry-wrapped version of the request function.
 * Usage:
 *   const requestWithRetry = createRetryRequest({ maxRetries: 3 });
 *   const data = await requestWithRetry("/api/products");
 */
export function createRetryRequest(options: RetryRequestOptions = {}) {
  const {
    maxRetries = 3,
    retryDelayMs = 1000,
    retryableStatuses = DEFAULT_RETRYABLE_STATUSES,
    retryableCodes = DEFAULT_RETRYABLE_CODES,
    onRetry,
  } = options;

  const isRetryableError = (error: unknown): boolean => {
    if (isApiError(error)) {
      if (retryableStatuses.includes(error.status)) return true;
      if (retryableCodes.includes(error.name ?? "")) return true;
      if (error.isNetworkError) return true;
      return false;
    }
    return false;
  };

  const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms));

  return async function requestWithRetry<T>(
    path: string,
    opts?: Parameters<typeof request>[1]
  ): Promise<T> {
    let lastErr: unknown = null;

    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      try {
        return await request<T>(path, opts);
      } catch (err) {
        lastErr = err;

        if (!isRetryableError(err) || attempt > maxRetries) {
          throw err;
        }

        onRetry?.(attempt, err);
        await sleep(retryDelayMs * attempt); // exponential backoff
      }
    }

    throw lastErr;
  };
}

/**
 * Create an ApiError from any error value with consistent formatting.
 */
export function createApiError(
  error: unknown,
  defaultMessage: string = "خطای نامرزی رخ داد."
): ApiError {
  if (isApiError(error)) return error;

  if (error instanceof Error) {
    return new ApiError(error.message, {
      status: 0,
      data: null,
      isNetworkError: !("status" in error),
    });
  }

  return new ApiError(defaultMessage, {
    status: 0,
    data: null,
    isNetworkError: true,
  });
}

export { isApiError, ApiError } from "@/api/types";