"use client";

import { useCallback } from "react";
import { toast as sonnerToast } from "sonner";
import { errorInfo, type ErrorInfo } from "@/lib/apiError";
import { api } from "@/api";

interface UseApiErrorOptions {
  /** Callback when auth error occurs (login redirect is skipped if provided) */
  onAuthError?: () => void;
  /** Show toast notification (default: true) */
  showToast?: boolean;
  /** Auto-retry count for network errors (default: 0 - no retry) */
  maxRetries?: number;
  /** Called before retry attempt */
  onRetryAttempt?: (attempt: number) => void;
}

/**
 * Enhanced hook for handling API errors consistently across the frontend.
 *
 * Features:
 * - Persian error messages via errorInfo()
 * - Sonner toast notifications with optional retry action
 * - Auth error handling (401/403) with optional custom callback
 * - Retry support for transient network errors
 * - Returns structured ErrorInfo for inline display
 */
export function useApiError(opts?: UseApiErrorOptions) {
  const { onAuthError, showToast = true, maxRetries = 0, onRetryAttempt } = opts ?? {};

  const handle = useCallback(
    (err: unknown): ErrorInfo => {
      const info = errorInfo(err);

      // Show toast notification
      if (showToast) {
        try {
          const action: { label: string; onClick: () => void } | undefined =
            info.isRetryable && maxRetries > 0
              ? {
                  label: "تلاش مجدد",
                  onClick: () => {
                    if (onRetryAttempt) onRetryAttempt(info.attempt ?? 1);
                    window.dispatchEvent(new CustomEvent("api:retry", { detail: err }));
                  },
                }
              : info.isAuthError
                ? {
                    label: "ورود دوباره",
                    onClick: () => {
                      onAuthError?.();
                      if (!onAuthError) {
                        api.auth.redirectToLogin(window.location.href);
                      }
                    },
                  }
                : undefined;

          sonnerToast(info.isAuthError ? "خطای احراز هویت" : "خطا", {
            description: info.message,
            action,
            duration: info.isAuthError ? 8000 : 6000,
          });
        } catch {
          /* sonner may not be available in SSR; ignore */
        }
      }

      // Handle auth errors
      if (info.isAuthError) {
        onAuthError?.();
        if (!onAuthError) {
          api.auth.redirectToLogin(window.location.href);
        }
      }

      return info;
    },
    [showToast, maxRetries, onAuthError, onRetryAttempt],
  );

  return { handle, errorInfo };
}