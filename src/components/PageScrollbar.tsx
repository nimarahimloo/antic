"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const IDLE_FADE_MS = 900;

/**
 * Custom page scrollbar: a slim antique-gold pill pinned to the right
 * edge that only appears while the visitor is scrolling (or dragging /
 * hovering it) and fades out when idle. It replaces the native window
 * scrollbar via the `.custom-scrollbar-active` class on <html> (added
 * only while this component is mounted, so no-JS still gets the native
 * bar). Inner scroll containers keep styled native gold scrollbars.
 */
export default function PageScrollbar() {
  const [visible, setVisible] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [thumb, setThumb] = useState({ heightPct: 0, topPct: 0, scrollPct: 0 });
  const idleTimer = useRef<number | null>(null);
  const dragRef = useRef<{ startY: number; startScroll: number } | null>(null);

  const measure = useCallback(() => {
    const doc = document.documentElement;
    const docH = doc.scrollHeight;
    const viewH = window.innerHeight;
    const maxScroll = Math.max(0, docH - viewH);
    if (maxScroll <= 0) {
      setThumb({ heightPct: 0, topPct: 0, scrollPct: 0 });
      return;
    }
    const heightPct = Math.min(100, Math.max(6, (viewH / docH) * 100));
    const scrollPct = (window.scrollY / maxScroll) * 100;
    const topPct = (scrollPct / 100) * (100 - heightPct);
    setThumb({ heightPct, topPct, scrollPct: Math.round(scrollPct) });
  }, []);

  const show = useCallback(() => {
    setVisible(true);
    if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => {
      if (!dragRef.current) setVisible(false);
    }, IDLE_FADE_MS);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("custom-scrollbar-active");
    measure(); // eslint-disable-line react-hooks/set-state-in-effect
    show();

    const onScroll = () => {
      measure();
      show();
    };
    const onResize = () => {
      measure();
      show();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => measure())
        : null;
    observer?.observe(document.body);

    return () => {
      root.classList.remove("custom-scrollbar-active");
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    };
  }, [measure, show]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic or already-released pointers: drag still tracks via window move fallback below.
    }
    dragRef.current = { startY: event.clientY, startScroll: window.scrollY };
    setDragging(true);
    show();
  };

  const handleDragMove = useCallback(
    (clientY: number) => {
      const drag = dragRef.current;
      if (!drag) return;
      const docH = document.documentElement.scrollHeight;
      const viewH = window.innerHeight;
      const maxScroll = Math.max(0, docH - viewH);
      const thumbH = viewH * (thumb.heightPct / 100);
      const travel = Math.max(1, viewH - thumbH);
      const next = drag.startScroll + ((clientY - drag.startY) / travel) * maxScroll;
      window.scrollTo({ top: Math.min(maxScroll, Math.max(0, next)), behavior: "auto" });
    },
    [thumb.heightPct],
  );

  const endDrag = useCallback(() => {
    dragRef.current = null;
    setDragging(false);
    show();
  }, [show]);

  // Window-level listeners keep the drag alive even without pointer capture.
  useEffect(() => {
    if (!dragging) return;
    const onMove = (event: PointerEvent) => handleDragMove(event.clientY);
    const onUp = () => endDrag();
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragging, handleDragMove, endDrag]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const page = window.innerHeight * 0.9;
    let handled = true;
    switch (event.key) {
      case "ArrowDown":
        window.scrollBy({ top: 80, behavior: "auto" });
        break;
      case "ArrowUp":
        window.scrollBy({ top: -80, behavior: "auto" });
        break;
      case "PageDown":
        window.scrollBy({ top: page, behavior: "auto" });
        break;
      case "PageUp":
        window.scrollBy({ top: -page, behavior: "auto" });
        break;
      case "Home":
        window.scrollTo({ top: 0, behavior: "auto" });
        break;
      case "End":
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "auto" });
        break;
      default:
        handled = false;
    }
    if (handled) {
      event.preventDefault();
      show();
    }
  };

  if (thumb.heightPct <= 0) return null;

  return (
    <div aria-hidden={false} className="pointer-events-none fixed right-0 top-0 z-[55] h-full w-[14px]">
      <div
        role="scrollbar"
        aria-label="اسکرول صفحه"
        aria-controls="main-content"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={thumb.scrollPct}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={(event) => handleDragMove(event.clientY)}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        className={cn(
          "pointer-events-auto absolute right-[5px] cursor-grab rounded-full opacity-0 transition-[opacity,width] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing motion-reduce:transition-none",
          (visible || dragging) && "opacity-100",
          dragging ? "w-[7px]" : "w-[4px] hover:w-[7px]",
        )}
        style={{
          height: `${thumb.heightPct}%`,
          top: `${thumb.topPct}%`,
          backgroundImage:
            "linear-gradient(180deg, hsl(var(--gold-light)), hsl(var(--gold)) 55%, hsl(var(--gold-dark)))",
          boxShadow: "0 0 10px hsl(var(--primary) / 0.45)",
        }}
      />
    </div>
  );
}
