"use client";

import { useCallback } from "react";
import { toast as sonnerToast } from "sonner";
import { errorInfo, type ErrorInfo } from "@/lib/apiError";

interface ErrorToastOptions {
  /** Show toast automatically on error */
  showToast?: boolean;
  /** Custom duration in ms */
  duration?: number;
  /** Called when retry action is clicked */
  onRetry?: (error: unknown) => void;
  /** Called when error is dismissed */
  onDismiss?: (error: unknown) => void;
}

/**
 * Show a Persian error toast with optional retry action.
 * Returns the toast id so it can be dismissed programmatically.
 */
export function showErrorToast(
  error: unknown,
  options: ErrorToastOptions = {}
): string | number {
  const { showToast = true, duration, onRetry, onDismiss } = options;
  if (!showToast) return -1;

  const info: ErrorInfo = errorInfo(error);

  const action = info.isRetryable && onRetry
    ? {
        label: "تلاش مجدد",
        onClick: () => {
          void onRetry(error);
        },
      }
    : undefined;

  const icon = info.isNetworkError
    ? "📴"
    : info.isAuthError
      ? "🔒"
      : "⚠";

  const toastId = sonnerToast(info.isAuthError ? "خطای احراز هویت" : "خطا", {
    description: info.message,
    action,
    duration: duration ?? 6000,
    icon,
    className: `${info.isNetworkError ? "border-orange-500" : info.isAuthError ? "border-red-500" : "border-destructive"}`,
    onDismiss: () => {
      if (onDismiss) onDismiss(error);
    },
  });

  return toastId;
}

/**
 * Hook for showing error toasts with retry support.
 */
export function useErrorToast(options: ErrorToastOptions = {}) {
  const show = useCallback(
    (error: unknown): string | number => {
      return showErrorToast(error, options);
    },
    [options]
  );

  return { showError: show };
}