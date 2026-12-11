"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { OptimizedImage } from "@/components/ui/image";
import {
  fetchStories,
  loadStoryIds,
  saveStoryIds,
  storyTimeFa,
  type StoryItem,
} from "@/lib/stories";
import { cn } from "@/lib/utils";

const StoriesViewer = dynamic(() => import("@/components/stories/StoriesViewer"), {
  ssr: false,
});

/** Loads the public stories feed (optionally seeded with server data). */
export function useStories(initial: StoryItem[] | null = null): StoryItem[] | null {
  const [stories, setStories] = useState<StoryItem[] | null>(initial);
  useEffect(() => {
    const controller = new AbortController();
    fetchStories(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setStories(data.stories);
      })
      .catch(() => {
        // Keep the server-provided list (or empty state) on failure.
      });
    return () => controller.abort();
  }, []);
  return stories;
}

function StoryThumb({ story, className }: { story: StoryItem; className?: string }) {
  if (story.mediaType === "VIDEO" && !story.thumbnailUrl) {
    return (
      <video
        src={story.mediaUrl}
        muted
        playsInline
        preload="metadata"
        aria-hidden="true"
        className={className}
      />
    );
  }
  return (
    <OptimizedImage
      src={story.thumbnailUrl || story.mediaUrl}
      alt=""
      width={96}
      height={96}
      className={className}
    />
  );
}

interface StoriesRailProps {
  /** Server-rendered initial stories (homepage ISR); refreshed on mount. */
  initialStories?: StoryItem[] | null;
  /** Pre-fetched stories (used by the under-header bar). */
  stories?: StoryItem[] | null;
  /** Smaller rings for the fixed under-header bar. */
  compact?: boolean;
  /** Float the rail over the homepage hero slider instead of taking flow space. */
  overlay?: boolean;
}

/**
 * Instagram-style stories rail: gradient rings that open the full-screen
 * story viewer. Rings turn gray once the story has been seen.
 */
export function StoriesRail({ initialStories = null, stories: storiesProp = null, compact = false, overlay = false }: StoriesRailProps) {
  const fetched = useStories(storiesProp ? null : initialStories);
  const stories = storiesProp ?? fetched;
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [seenIds, setSeenIds] = useState<string[]>([]);

  useEffect(() => {
    // localStorage is only available after mount (SSR/hydration safety).
    setSeenIds(loadStoryIds("seen")); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  const markSeen = useCallback((id: string) => {
    setSeenIds((previous) => {
      if (previous.includes(id)) return previous;
      const next = [...previous, id];
      saveStoryIds("seen", next);
      return next;
    });
  }, []);

  if (!stories?.length) return null;

  const username = stories[0]?.username || "پرده آنتیک";
  const latinUsername = /[a-zA-Z]/.test(username);

  const row = (
    <div
      className={cn(
        "flex gap-3 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        compact ? "gap-3.5" : "sm:gap-5",
      )}
    >
      {stories.map((story, index) => {
        const seen = seenIds.includes(story.id);
        const rel = storyTimeFa(story.publishedAt);
        return (
          <button
            key={story.id}
            type="button"
            onClick={() => setViewerIndex(index)}
            aria-label={`استوری ${username}${rel ? `، ${rel} پیش` : ""}${seen ? "، دیده‌شده" : ""}`}
            className="group flex shrink-0 flex-col items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-full"
          >
            <span
              aria-hidden="true"
              className={cn(
                "rounded-full p-[3px] transition-transform duration-300 group-hover:scale-[1.04] group-active:scale-95 motion-reduce:transition-none",
                seen
                  ? "bg-border/70"
                  : "bg-gradient-to-tr from-[#feda75] via-[#fa7e1e] via-35% to-[#d62976] to-70%",
              )}
            >
              <span
                className={cn(
                  "block h-14 w-14 overflow-hidden rounded-full border-2 border-background bg-secondary",
                  !compact && "sm:h-[4.25rem] sm:w-[4.25rem]",
                )}
              >
                <StoryThumb story={story} className="h-full w-full object-cover" />
              </span>
            </span>
            <span
              dir={latinUsername ? "ltr" : "rtl"}
              className="w-full max-w-[4rem] truncate text-center font-body text-[11px] text-foreground/80 sm:max-w-[4.5rem]"
            >
              {username}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {compact ? (
        row
      ) : (
        <section
          aria-label="استوری‌های اینستاگرام"
          className={cn(
            "py-4 sm:py-5",
            overlay ? "pointer-events-none absolute inset-x-0 top-0 z-20" : "relative",
          )}
        >
          <div className="ds-container relative">
            <div
              className={cn(
                "ds-glass rounded-[1.6rem] px-4 py-3 sm:rounded-[1.9rem] sm:px-5 sm:py-3.5",
                overlay && "pointer-events-auto",
              )}
            >
              {row}
            </div>
          </div>
        </section>
      )}
      {viewerIndex !== null ? (
        <StoriesViewer
          stories={stories}
          startIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onSeen={markSeen}
        />
      ) : null}
    </>
  );
}
