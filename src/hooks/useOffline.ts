"use client";

import { useCallback, useEffect, useState } from "react";

export interface OfflineState {
  isOnline: boolean;
  lastOnline: Date | null;
  lastOffline: Date | null;
  reconnectCount: number;
}

/**
 * Track online/offline connection state.
 * Returns current state and a `reconnect` function to force re-check.
 */
export function useOffline(): OfflineState & { reconnect: () => void } {
  const [state, setState] = useState<OfflineState>({
    isOnline: typeof navigator !== "undefined" && navigator.onLine,
    lastOnline: typeof navigator !== "undefined" && navigator.onLine ? new Date() : null,
    lastOffline: typeof navigator !== "undefined" && !navigator.onLine ? new Date() : null,
    reconnectCount: 0,
  });

  const handleOnline = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isOnline: true,
      lastOnline: new Date(),
      reconnectCount: prev.reconnectCount + 1,
    }));
  }, []);

  const handleOffline = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isOnline: false,
      lastOffline: new Date(),
    }));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [handleOnline, handleOffline]);

  const reconnect = useCallback(() => {
    if (typeof window === "undefined") return;
    window
      .fetch("/api/health", { method: "HEAD", cache: "no-store" })
      .then(() => {
        if (!state.isOnline) {
          handleOnline();
        }
      })
      .catch(() => {
        if (state.isOnline) {
          handleOffline();
        }
      });
  }, [state.isOnline, handleOnline, handleOffline]);

  return { ...state, reconnect };
}