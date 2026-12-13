"use client";

import { useSyncExternalStore } from "react";

function emptySubscribe() {
  return () => {};
}

/**
 * False during SSR and the first client render; true right after mount.
 *
 * Gate settings/browser-driven rendering behind this so the server HTML and
 * the first client render are always identical (hydration-safe). Async
 * settings fetched by AuthProvider can otherwise land while a Suspense
 * subtree is still hydrating and change its first client render.
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}
