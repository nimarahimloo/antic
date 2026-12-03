"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

const MAX_PENDING_MS = 15_000;
const SETTLE_DELAY_MS = 180;

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const lastRouteKey = useRef(routeKey);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const clearTimer = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };

    const onDocumentClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;

      let destination: URL;
      try {
        destination = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      if (destination.origin !== window.location.origin || destination.protocol !== window.location.protocol) return;
      if (destination.pathname === window.location.pathname && destination.search === window.location.search) return;

      clearTimer();
      setPending(true);
      timer.current = setTimeout(() => setPending(false), MAX_PENDING_MS);
    };

    document.addEventListener("click", onDocumentClick, true);
    return () => {
      document.removeEventListener("click", onDocumentClick, true);
      clearTimer();
    };
  }, []);

  useEffect(() => {
    if (lastRouteKey.current === routeKey) return;
    lastRouteKey.current = routeKey;
    if (!pending) return;

    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setPending(false);
      timer.current = null;
    }, SETTLE_DELAY_MS);
  }, [routeKey, pending]);

  if (!pending) return null;

  return (
    <>
      <div className="nav-progress nav-progress--active" aria-hidden="true" />
      <span className="sr-only" role="status" aria-live="polite">
        در حال باز شدن صفحه…
      </span>
    </>
  );
}
