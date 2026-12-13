"use client";

import { useSyncExternalStore } from "react";

function subscribe(onStoreChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onStoreChange);
  return () => query.removeEventListener("change", onStoreChange);
}

function getSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getServerSnapshot() {
  return false;
}

/**
 * Hydration-safe prefers-reduced-motion.
 *
 * framer-motion's useReducedMotion reads matchMedia during the first client
 * render, so it diverges from the server HTML for reduced-motion users
 * (conditional buttons, initial animation styles) and breaks hydration.
 * useSyncExternalStore with a server snapshot of `false` keeps the first
 * client render identical to the server, then updates right after mount.
 */
export function useReducedMotionSafe(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
