"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Stories from "react-insta-stories";
import { ExternalLink, Heart, Volume2, VolumeX, X } from "lucide-react";
import { loadStoryIds, saveStoryIds, storyTimeFa, type StoryItem } from "@/lib/stories";
import { cn } from "@/lib/utils";

interface StoriesViewerProps {
  stories: StoryItem[];
  startIndex: number;
  onClose: () => void;
  onSeen: (id: string) => void;
}

/**
 * Full-screen Instagram-style story viewer built on react-insta-stories:
 * segmented progress, tap zones, press-and-hold to pause, keyboard
 * navigation and per-story headers are provided by the package; this
 * wrapper adds the overlay chrome (close, like, sound, Instagram link).
 */
export default function StoriesViewer({ stories, startIndex, onClose, onSeen }: StoriesViewerProps) {
  const visibleStories = useMemo(() => stories.slice(startIndex), [stories, startIndex]);
  const [current, setCurrent] = useState(0);
  const [muted, setMuted] = useState(true);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [size, setSize] = useState({ width: 390, height: 700 });
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // localStorage is only available after mount (SSR/hydration safety).
    setLikedIds(loadStoryIds("liked")); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  useEffect(() => {
    const update = () => {
      setSize({
        width: Math.min(window.innerWidth, 430),
        height: Math.min(window.innerHeight, 760),
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  // react-insta-stories reads `muted` only once at mount and React's muted
  // prop does not reliably set the IDL property, which leaves video stories
  // stuck paused (blocked autoplay) and the sound toggle without effect.
  // Sync the live <video> element ourselves on slide/mute changes.
  useEffect(() => {
    const video = frameRef.current?.querySelector("video");
    if (!video) return;
    video.muted = muted;
    if (video.paused) {
      video.play().catch(() => {
        // Autoplay with sound needs a user gesture; stay paused/muted.
      });
    }
  }, [muted, current]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const toggleLike = useCallback(() => {
    const id = visibleStories[current]?.id;
    if (!id) return;
    setLikedIds((previous) => {
      const next = previous.includes(id)
        ? previous.filter((v) => v !== id)
        : [...previous, id];
      saveStoryIds("liked", next);
      return next;
    });
  }, [current, visibleStories]);

  const packageStories = useMemo(
    () =>
      visibleStories.map((story) => ({
        url: story.mediaUrl,
        type: story.mediaType === "VIDEO" ? "video" : "image",
        ...(story.mediaType === "VIDEO" ? {} : { duration: 5000 }),
        muted,
        header: {
          heading: story.username || "پرده آنتیک",
          subheading: story.groupTitle || storyTimeFa(story.publishedAt),
          profileImage: story.avatarUrl || "",
        },
      })),
    [visibleStories, muted],
  );

  const currentStory = visibleStories[current];
  const liked = currentStory ? likedIds.includes(currentStory.id) : false;

  // Portal to <body>: animated ancestors (e.g. .page-enter) create a
  // containing block that would otherwise break position:fixed centering.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="استوری‌ها"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/95 backdrop-blur-sm sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={frameRef}
        className="animate-in relative overflow-hidden bg-black fade-in zoom-in-[0.98] duration-200 [touch-action:none] motion-reduce:animate-none sm:rounded-2xl"
        style={{ width: size.width, height: size.height }}
      >
        <Stories
          stories={packageStories}
          width={size.width}
          height={size.height}
          defaultInterval={5000}
          keyboardNavigation
          storyContainerStyles={{ backgroundColor: "#000" }}
          header={(header: { heading: string; subheading: string; profileImage: string }) => (
            <div dir="ltr" style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px" }}>
              {header?.profileImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={header.profileImage}
                  alt=""
                  style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover", border: "2px solid rgba(255,255,255,0.85)", background: "#fff" }}
                />
              ) : null}
              <div style={{ lineHeight: 1.25 }}>
                <div dir="auto" style={{ color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: "inherit" }}>
                  {header?.heading}
                </div>
                {header?.subheading ? (
                  <div style={{ color: "rgba(255,255,255,0.7)", fontSize: 11 }}>{header.subheading}</div>
                ) : null}
              </div>
            </div>
          )}
          onStoryStart={(_story: unknown, index: unknown) => {
            const i = typeof index === "number" ? index : 0;
            setCurrent(i);
            const id = visibleStories[i]?.id;
            if (id) onSeen(id);
          }}
          onStoryEnd={(_story: unknown, index: unknown) => {
            const i = typeof index === "number" ? index : 0;
            const id = visibleStories[i]?.id;
            if (id) onSeen(id);
          }}
          onAllStoriesEnd={onClose}
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="بستن استوری‌ها"
          className="absolute right-2.5 top-2.5 z-[1002] flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur transition hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1002] flex items-center gap-2 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-3 pb-4 pt-10">
          {currentStory?.permalink ? (
            <a
              href={currentStory.permalink}
              target="_blank"
              rel="noreferrer"
              className="pointer-events-auto inline-flex min-h-[2.75rem] items-center gap-1.5 rounded-full bg-white/15 px-3.5 font-body text-xs font-bold text-white backdrop-blur transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
              مشاهده در اینستاگرام
            </a>
          ) : (
            <span className="flex-1" aria-hidden="true" />
          )}
          <span className="flex-1" aria-hidden="true" />
          {currentStory?.mediaType === "VIDEO" ? (
            <button
              type="button"
              onClick={() => setMuted((v) => !v)}
              aria-label={muted ? "با صدا پخش شود" : "بی‌صدا شود"}
              aria-pressed={!muted}
              className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {muted ? <VolumeX className="h-5 w-5" aria-hidden /> : <Volume2 className="h-5 w-5" aria-hidden />}
            </button>
          ) : null}
          <button
            type="button"
            onClick={toggleLike}
            aria-label={liked ? "حذف پسندیدن استوری" : "پسندیدن استوری"}
            aria-pressed={liked}
            className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Heart
              className={cn("h-5 w-5 transition-transform", liked && "scale-110 fill-rose-500 text-rose-500")}
              aria-hidden
            />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
