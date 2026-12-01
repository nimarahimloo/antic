"use client";

import { useEffect } from "react";

/**
 * Register the hand-maintained service worker without blocking page rendering.
 * The browser checks for updates as part of register(); another check is made
 * when the tab becomes visible again.
 */
export function PWARegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV === "development" || !("serviceWorker" in navigator)) {
      return undefined;
    }

    let disposed = false;
    let registration: ServiceWorkerRegistration | null = null;

    const register = async () => {
      try {
        const result = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        if (disposed) return;
        registration = result;
        console.info("[PWA] Service Worker registered:", result.scope);
      } catch (error) {
        if (!disposed) {
          console.error("[PWA] Service Worker registration failed:", error);
        }
      }
    };

    const updateWhenVisible = () => {
      if (document.visibilityState === "visible" && registration) {
        void registration.update().catch((error) => {
          console.warn("[PWA] Service Worker update check failed:", error);
        });
      }
    };

    void register();
    document.addEventListener("visibilitychange", updateWhenVisible);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", updateWhenVisible);
    };
  }, []);

  return null;
}
