"use client";

import { useCallback, useRef, useState } from "react";
import { isApiError } from "@/api/types";
import { errorInfo } from "@/lib/apiError";

interface UseRetryOptions {
  maxRetries?: number;
  retryDelayMs?: number;
  onRetry?: (attempt: number, error: unknown) => void;
  onExhausted?: (error: unknown) => void;
  retryableStatuses?: number[];
  retryableCodes?: string[];
}

interface UseRetryState {
  isRetrying: boolean;
  attempt: number;
  lastError: unknown | null;
}

export function useRetry(
  options: UseRetryOptions = {}
): {
  execute: <U>(fn: () => Promise<U>) => Promise<U | undefined>;
  state: UseRetryState;
  reset: () => void;
} {
  const {
    maxRetries = 3,
    retryDelayMs = 1000,
    onRetry,
    onExhausted,
    retryableStatuses = [408, 429, 500, 502, 503, 504],
    retryableCodes = ["NETWORK_ERROR", "EXTERNAL_SERVICE_ERROR", "DATABASE_ERROR", "INTERNAL_ERROR"],
  } = options;

  const [state, setState] = useState<UseRetryState>({
    isRetrying: false,
    attempt: 0,
    lastError: null,
  });

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isRetryableError = (
    error: unknown,
    retryableStatuses: number[],
    retryableCodes: string[]
  ): boolean => {
    if (isApiError(error)) {
      if (retryableStatuses.includes(error.status)) return true;
      if (retryableCodes.includes(error.name ?? "")) return true;
      if (error.isNetworkError) return true;
      return false;
    }
    const info = errorInfo(error);
    return info.isNetworkError || retryableCodes.includes(info.code);
  };

  const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms));

  const execute = useCallback(async <U>(fn: () => Promise<U>): Promise<U | undefined> => {
    let lastErr: unknown = null;
    let attempt = 0;

    setState({ isRetrying: true, attempt: 0, lastError: null });

    while (attempt <= maxRetries) {
      try {
        const result = await fn();
        setState({ isRetrying: false, attempt: 0, lastError: null });
        return result;
      } catch (err) {
        lastErr = err;
        attempt++;

        if (!isRetryableError(err, retryableStatuses, retryableCodes) || attempt > maxRetries) break;

        setState({ isRetrying: true, attempt, lastError: err });
        onRetry?.(attempt, err);

        await sleep(retryDelayMs * attempt); // exponential backoff
      }
    }

    setState({ isRetrying: false, attempt, lastError: lastErr });
    onExhausted?.(lastErr);
    return undefined;
  }, [maxRetries, retryDelayMs, onRetry, onExhausted, retryableStatuses, retryableCodes]);

  const reset = useCallback(() => {
    setState({ isRetrying: false, attempt: 0, lastError: null });
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  return { execute, state, reset };
}