"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { errorInfo, type ErrorInfo } from "@/lib/apiError";

interface ErrorContextValue {
  /** Current global error (if any) */
  error: ErrorInfo | null;
  /** Set a global error (e.g. from a route handler) */
  setError: (error: unknown) => void;
  /** Clear the global error */
  clearError: () => void;
  /** Whether an error is currently being shown */
  hasError: boolean;
}

const ErrorContext = createContext<ErrorContextValue | null>(null);

/**
 * Provider for global error state.
 * Wrap your app with this to enable cross-component error display.
 */
export function ErrorProvider({ children }: { children: ReactNode }) {
  const [error, setErrorState] = useState<ErrorInfo | null>(null);

  const setError = useCallback((err: unknown): void => {
    setErrorState(errorInfo(err));
  }, []);

  const clearError = useCallback((): void => {
    setErrorState(null);
  }, []);

  const hasError = error !== null;

  return (
    <ErrorContext.Provider value={{ error, setError, clearError, hasError }}>
      {children}
    </ErrorContext.Provider>
  );
}

/**
 * Hook to access global error state.
 * Must be used within an ErrorProvider.
 */
export function useGlobalError(): ErrorContextValue {
  const ctx = useContext(ErrorContext);
  if (!ctx) {
    throw new Error("useGlobalError must be used within an ErrorProvider");
  }
  return ctx;
}