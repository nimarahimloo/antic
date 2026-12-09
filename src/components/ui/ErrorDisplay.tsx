"use client";

import { useCallback } from "react";
import { AlertCircle, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { errorInfo, type ErrorInfo } from "@/lib/apiError";

interface ErrorDisplayProps {
  error: unknown;
  onRetry?: () => void | Promise<void>;
  onDismiss?: () => void;
  className?: string;
  title?: string;
  showRetry?: boolean;
  showDismiss?: boolean;
  retryLabel?: string;
  dismissLabel?: string;
}

/**
 * Inline error display with optional retry and dismiss actions.
 * Shows a structured Persian error message based on the error type.
 */
export function ErrorDisplay({
  error,
  onRetry,
  onDismiss,
  className,
  title = "خطا",
  showRetry = true,
  showDismiss = true,
  retryLabel = "تلاش مجدد",
  dismissLabel = "بستن",
}: ErrorDisplayProps) {
  const info: ErrorInfo = errorInfo(error);

  const handleRetry = useCallback(() => {
    if (onRetry) {
      void onRetry();
    }
  }, [onRetry]);

  const handleDismiss = useCallback(() => {
    if (onDismiss) {
      onDismiss();
    }
  }, [onDismiss]);

  return (
    <div className={className}>
      <Card>
        <CardHeader className="flex flex-row items-center space-between rtl:flex-row-reverse">
          <CardTitle className="flex items-center gap-2">
            <AlertCircle size={18} strokeWidth={2} />
            {title}
          </CardTitle>
          {showDismiss && (
            <Button variant="ghost" size="sm" onClick={handleDismiss}>
              <X size={14} />
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3 text-sm">
            <div className="flex-shrink-0 mt-0.5">
              {info.isNetworkError && (
                <span className="text-destructive" aria-label="خطای شبکه">📴</span>
              )}
              {info.isAuthError && (
                <span className="text-destructive" aria-label="خطای احراز هویت">🔒</span>
              )}
              {!info.isNetworkError && !info.isAuthError && (
                <span className="text-muted-foreground">⚠</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-foreground">{info.message}</p>
              {info.requestId && (
                <p className="text-xs text-muted-foreground font-mono mt-1">
                  شناسه درخواست: {info.requestId}
                </p>
              )}
              {info.isRetryable && (
                <p className="text-xs text-destructive mt-1">
                  این خطا قابل تلاش مجدد است.
                </p>
              )}
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex flex-row items-center gap-2 rtl:flex-row-reverse">
          {showRetry && info.isRetryable && onRetry && (
            <Button onClick={handleRetry} size="sm" className="flex-1">
              <RefreshCw size={16} className="mr-2 rtl:ml-2 rtl:-mr-2" />
              {retryLabel}
            </Button>
          )}
          {showDismiss && (
            <Button variant="outline" size="sm" onClick={handleDismiss}>
              {dismissLabel}
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}