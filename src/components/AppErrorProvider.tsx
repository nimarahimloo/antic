"use client";

import { useEffect, type ReactNode } from "react";
import { ErrorProvider as ErrorStateProvider, useGlobalError } from "@/lib/errorContext";
import { installGlobalErrorHandlers } from "@/lib/globalErrorHandler";
import { useOffline } from "@/hooks/useOffline";
import { ErrorDisplay } from "@/components/ui/ErrorDisplay";
import { toast } from "sonner";

/**
 * App-level error provider that:
 * 1. Installs global error handlers (window.onerror, unhandledrejection)
 * 2. Tracks online/offline state
 * 3. Shows global error toasts for unhandled errors
 * 4. Provides ErrorDisplay for inline error rendering
 */
export function AppErrorProvider({ children }: { children: ReactNode }) {
  // Install global error handlers once
  useEffect(() => {
    installGlobalErrorHandlers({
      logToConsole: true,
      context: {
        app: "pardehantic-frontend",
        version: process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0",
      },
    });
  }, []);

  const { isOnline } = useOffline();
  const { error, clearError, hasError } = useGlobalError();

  // Show toast when global error is set
  useEffect(() => {
    if (!error) return;

    const id = toast(error.message, {
      description: error.isNetworkError
        ? "لطفاً اتصال اینترنت را بررسی کنید و صفحه را بازخوانی کنید."
        : error.isAuthError
          ? "لطفاً دوباره وارد سیستم شوید."
          : undefined,
      action:
        error.isNetworkError
          ? {
              label: "بازخوانی",
              onClick: () => {
                window.location.reload();
              },
            }
          : error.isRetryable
            ? {
                label: "تلاش مجدد",
                onClick: () => {
                  window.dispatchEvent(new CustomEvent("api:retry"));
                },
              }
            : undefined,
      duration: error.isNetworkError ? 10000 : 6000,
      icon: error.isNetworkError ? "📴" : error.isAuthError ? "🔒" : "⚠",
    });

    return () => {
      toast.dismiss(id);
    };
  }, [error]);

  // Show offline/online toasts
  useEffect(() => {
    if (!isOnline) {
      toast("اتصال اینترنت قطع شد", {
        description: "برخی امکانات سایت ممکن است در دسترس نباشند.",
        duration: 4000,
        icon: "📴",
      });
    }
  }, [isOnline]);

  return (
    <ErrorStateProvider>
      {children}
      {hasError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50">
          <ErrorDisplay error={error?.message ?? "خطای نامشخص"} onDismiss={clearError} />
        </div>
      )}
    </ErrorStateProvider>
  );
}