"use client";

import { useEffect } from "react";

/**
 * Register the hand-maintained service worker once per browser tab.
 *
 * The browser performs update checks as part of register() and its normal
 * service-worker lifecycle. Do not call registration.update() on every
 * visibility change: overlapping update checks can race with registration
 * replacement and produce InvalidStateError in Chromium.
 */
let registrationPromise: Promise<ServiceWorkerRegistration> | null = null;

function registerServiceWorker() {
  if (!registrationPromise) {
    registrationPromise = navigator.serviceWorker
      .register("/sw.js", {
        scope: "/",
        // Always fetch the worker script from the network, not an HTTP cache.
        updateViaCache: "none",
      })
      .catch((error: unknown) => {
        // Permit a later mount to retry after a transient registration failure.
        registrationPromise = null;
        throw error;
      });
  }

  return registrationPromise;
}

export function PWARegistration() {
  useEffect(() => {
    if (
      process.env.NODE_ENV === "development" ||
      !("serviceWorker" in navigator)
    ) {
      return undefined;
    }

    let disposed = false;

    void registerServiceWorker()
      .then((registration) => {
        if (disposed) return;
        console.info("[PWA] Service Worker registered:", registration.scope);
      })
      .catch((error: unknown) => {
        if (!disposed) {
          console.error("[PWA] Service Worker registration failed:", error);
        }
      });

    return () => {
      disposed = true;
    };
  }, []);

  return null;
}
