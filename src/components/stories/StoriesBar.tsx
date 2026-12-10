"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { StoriesRail, useStories } from "@/components/stories/StoriesRail";
import { cn } from "@/lib/utils";

const SHOW_AFTER_PX = 160;
const HIDE_BEFORE_PX = 60;

/**
 * Stories bar pinned under the fixed header on non-home pages.
 * It slides in smoothly once the visitor has scrolled a bit and hides
 * again near the top. On the homepage the rail is rendered inline
 * instead (see (public)/page.tsx), so this component stays out of the way.
 */
export default function StoriesBar() {
  const pathname = usePathname();
  const stories = useStories();
  const [visible, setVisible] = useState(false);
  const ticking = useRef(false);

  useEffect(() => {
    if (pathname === "/") return;
    const onScroll = () => {
      if (ticking.current) return;
      ticking.current = true;
      requestAnimationFrame(() => {
        ticking.current = false;
        const y = window.scrollY;
        setVisible((prev) => (y > SHOW_AFTER_PX ? true : y < HIDE_BEFORE_PX ? false : prev));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  if (pathname === "/" || !stories?.length) return null;

  return (
    <div
      aria-hidden={!visible}
      inert={!visible}
      className={cn(
        "fixed inset-x-0 top-[var(--ds-header-h)] z-30 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        visible ? "translate-y-0" : "pointer-events-none -translate-y-[110%]",
      )}
    >
      <div className="border-b border-border/60 bg-background/90 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.85)] backdrop-blur-xl">
        <div className="ds-container py-2.5">
          <StoriesRail stories={stories} compact />
        </div>
      </div>
    </div>
  );
}
