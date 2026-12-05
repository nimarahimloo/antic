"use client";

import { useEffect } from "react";

export function useSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;

    let current = window.scrollY;
    let target = current;
    let raf: number | null = null;

    function insideScrollable(el: EventTarget | null) {
      let element = el as HTMLElement | null;
      while (element && element !== document.body) {
        const style = window.getComputedStyle(element);
        if (/(auto|scroll)/.test(style.overflowY) && element.scrollHeight > element.clientHeight) return true;
        element = element.parentElement;
      }
      return false;
    }

    function maxScroll() {
      return document.documentElement.scrollHeight - window.innerHeight;
    }

    function step() {
      const diff = target - current;
      if (Math.abs(diff) < 0.5) {
        current = target;
        raf = null;
        window.scrollTo({ top: current, behavior: "instant" });
        return;
      }
      current += diff * 0.085;
      window.scrollTo({ top: current, behavior: "instant" });
      raf = requestAnimationFrame(step);
    }

    function start() {
      if (!raf) raf = requestAnimationFrame(step);
    }

    function onWheel(e: WheelEvent) {
      if (e.ctrlKey) return;
      if (document.body.style.overflow === "hidden") return;
      if (insideScrollable(e.target)) return;
      e.preventDefault();
      target = Math.max(0, Math.min(maxScroll(), target + e.deltaY));
      start();
    }

    function onScroll() {
      if (!raf) {
        current = window.scrollY;
        target = current;
      }
    }

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
}