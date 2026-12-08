"use client";

import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, RefreshCw } from "lucide-react";
import { errorInfo, type ErrorInfo } from "@/lib/apiError";

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  retryCount: number;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, reactErrorInfo: { componentStack: string }) => void;
  resetKeys?: unknown[];
  maxRetries?: number;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: 0,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      error,
      errorInfo: null,
      retryCount: 0,
    };
  }

  componentDidCatch(error: Error, reactErrorInfo: { componentStack: string }): void {
    const info = errorInfo(error);
    this.setState({ errorInfo: info });
    this.props.onError?.(error, reactErrorInfo);
  }

  retry = (): void => {
    const maxRetries = this.props.maxRetries ?? 3;
    if (this.state.retryCount >= maxRetries) return;
    this.setState(
      (prev) => ({ retryCount: prev.retryCount + 1, hasError: false, error: null, errorInfo: null }),
      () => {
        window.dispatchEvent(new Event("errorboundary:retry"));
      }
    );
  };

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <Card className="mx-auto max-w-md">
          <CardHeader>
            <CardTitle>خطا در بارگذاری صفحه</CardTitle>
            <CardDescription className="text-muted-foreground text-sm">
              متاسفانه خطایی در نمایش این بخش پیش آمد.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <AlertCircle size={16} />
              <span>{this.state.error?.message ?? "خطای نامشخص"}</span>
            </div>
            {this.state.errorInfo?.requestId && (
              <div className="text-xs text-muted-foreground bg-muted rounded p-2 font-mono">
                شناسه درخواست: {this.state.errorInfo.requestId}
              </div>
            )}
          </CardContent>
          <CardFooter className="flex gap-2">
            <Button
              onClick={this.retry}
              disabled={this.state.retryCount >= (this.props.maxRetries ?? 3)}
              className="flex-1"
            >
              <RefreshCw size={18} className="mr-2" />
              تلاش مجدد
            </Button>
            <Button onClick={() => window.location.reload()} variant="outline">
              بازخوانی صفحه
            </Button>
          </CardFooter>
        </Card>
      );
    }

    return this.props.children;
  }
}

export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  options?: Partial<ErrorBoundaryProps>
): React.ComponentType<P> {
  const WithErrorBoundary: React.ComponentType<P> = (props: P) => (
    <ErrorBoundary {...(options as ErrorBoundaryProps)}>
      <Component {...props} />
    </ErrorBoundary>
  );
  WithErrorBoundary.displayName = `WithErrorBoundary(${Component.displayName ?? Component.name ?? "Component"})`;
  return WithErrorBoundary;
}