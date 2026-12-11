"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { StoriesRail, useStories } from "@/components/stories/StoriesRail";
import type { StoryItem } from "@/lib/stories";

const HOME_PATH = "/";

/**
 * Stories strip pinned under the fixed header on every page except the
 * homepage, where the rail floats over the hero instead (see
 * (public)/page.tsx). It stays visible while scrolling; its measured height
 * is published as `--ds-stories-h` so other sticky toolbars and sidebars can
 * dock underneath it instead of sliding behind it.
 */
export default function StoriesBar({
  initialStories = null,
}: {
  /** Server-rendered initial stories; refreshed on mount. */
  initialStories?: StoryItem[] | null;
}) {
  const pathname = usePathname();
  const stories = useStories(initialStories);
  const show = pathname !== HOME_PATH && Boolean(stories?.length);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!show) return;
    const root = document.documentElement;
    const measure = () => {
      const height = barRef.current?.offsetHeight ?? 0;
      root.style.setProperty("--ds-stories-h", `${height}px`);
    };
    measure();
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (barRef.current) observer?.observe(barRef.current);
    return () => {
      observer?.disconnect();
      root.style.removeProperty("--ds-stories-h");
    };
  }, [show]);

  if (!show) return null;

  return (
    <div
      ref={barRef}
      role="region"
      aria-label="استوری‌های اینستاگرام"
      className="sticky top-[var(--ds-header-h)] z-30"
    >
      <div className="ds-glass ds-glass--toolbar">
        <div className="ds-container py-2.5">
          <StoriesRail stories={stories} compact />
        </div>
      </div>
    </div>
  );
}
