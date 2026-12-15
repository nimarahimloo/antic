"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { StoriesRail, useStories } from "@/components/stories/StoriesRail";
import { STORIES_ENABLED, type StoryItem } from "@/lib/stories";
import { cn } from "@/lib/utils";

const HOME_PATH = "/";

/** Scroll offset (px) after which the under-header stories bar appears. */
const SHOW_AFTER_PX = 120;

/**
 * Stories strip on every page except the homepage, where the rail floats
 * over the hero instead (see (public)/page.tsx). On other pages the strip
 * is fixed under the header and only appears once the visitor starts
 * scrolling; at the very top of the page it stays hidden. While visible,
 * its measured height is published as `--ds-stories-h` so other sticky
 * toolbars and sidebars can dock underneath it instead of sliding behind
 * it. Being fixed, it never pushes page content around.
 */
export default function StoriesBar({
  initialStories = null,
}: {
  /** Server-rendered initial stories; refreshed on mount. */
  initialStories?: StoryItem[] | null;
}) {
  const pathname = usePathname();
  const stories = useStories(initialStories);
  const show = STORIES_ENABLED && pathname !== HOME_PATH && Boolean(stories?.length);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!show) return;
    const onScroll = () => setVisible(window.scrollY > SHOW_AFTER_PX);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [show]);

  useEffect(() => {
    if (!show) return;
    const root = document.documentElement;
    const measure = () => {
      const height = visible ? (barRef.current?.offsetHeight ?? 0) : 0;
      root.style.setProperty("--ds-stories-h", `${height}px`);
    };
    measure();
    const observer =
      visible && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measure)
        : null;
    if (barRef.current) observer?.observe(barRef.current);
    return () => {
      observer?.disconnect();
      root.style.removeProperty("--ds-stories-h");
    };
  }, [show, visible]);

  if (!show) return null;

  return (
    <div
      ref={barRef}
      role="region"
      aria-label="استوری‌های اینستاگرام"
      aria-hidden={!visible}
      inert={!visible}
      className={cn(
        "fixed inset-x-0 top-[var(--ds-header-h)] z-30 transition-all duration-300 motion-reduce:transition-none",
        visible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-[110%] opacity-0",
      )}
    >
      <div className="ds-glass ds-glass--toolbar">
        <div className="ds-container py-2.5">
          <StoriesRail stories={stories} compact />
        </div>
      </div>
    </div>
  );
}
