"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Thin antique-gold progress bar for route transitions.
 *
 * Starts on any same-origin link click (and on back/forward), trickles
 * toward 88% while the next route loads, then completes to 100% and
 * fades out when the pathname/search actually changes. Also sweeps
 * briefly on the very first page load so cold loads have feedback too.
 */
function RouteProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  const activeRef = useRef(false);
  const mountedRef = useRef(false);
  const trickleRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);

  const clearTrickle = useCallback(() => {
    if (trickleRef.current !== null) {
      window.clearInterval(trickleRef.current);
      trickleRef.current = null;
    }
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
  }, []);

  const finish = useCallback(() => {
    clearTrickle();
    if (!activeRef.current) {
      setVisible(false);
      setWidth(0);
      return;
    }
    activeRef.current = false;
    setWidth(100);
    doneTimerRef.current = window.setTimeout(() => {
      setVisible(false);
      setWidth(0);
    }, 350);
  }, [clearTrickle]);

  const start = useCallback(() => {
    if (activeRef.current) return;
    activeRef.current = true;
    if (doneTimerRef.current !== null) {
      window.clearTimeout(doneTimerRef.current);
      doneTimerRef.current = null;
    }
    setVisible(true);
    setWidth(12);
    trickleRef.current = window.setInterval(() => {
      setWidth((w) => w + Math.max(1, (88 - w) * 0.08));
    }, 180);
    // Safety: never leave the bar running forever (e.g. blocked navigation).
    maxTimerRef.current = window.setTimeout(finish, 4000);
  }, [finish]);

  // Initial page-load sweep (first mount only).
  useEffect(() => {
    start();
    const timer = window.setTimeout(finish, 450);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Complete when the route actually changes.
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    finish();
  }, [routeKey, finish]);

  // Start on link clicks and back/forward navigation.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("tel:") || href.startsWith("mailto:")) return;
      if (anchor.target && anchor.target !== "_self") return;
      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (`${url.pathname}${url.search}` === `${window.location.pathname}${window.location.search}`) return;
      start();
    };
    const onPopState = () => start();
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, [start]);

  // Cleanup any pending timers on unmount.
  useEffect(() => {
    return () => {
      clearTrickle();
      if (doneTimerRef.current !== null) window.clearTimeout(doneTimerRef.current);
    };
  }, [clearTrickle]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] transition-opacity duration-300 motion-reduce:transition-none",
        visible ? "opacity-100" : "opacity-0",
      )}
    >
      <div
        className="h-full transition-[width] duration-200 ease-out motion-reduce:transition-none"
        style={{
          width: `${width}%`,
          backgroundImage:
            "linear-gradient(90deg, hsl(var(--gold-dark)), hsl(var(--gold)) 55%, hsl(var(--gold-light)))",
          boxShadow: "0 0 12px hsl(var(--primary) / 0.55)",
        }}
      />
    </div>
  );
}

export default function RouteProgress() {
  return (
    <Suspense fallback={null}>
      <RouteProgressInner />
    </Suspense>
  );
}
