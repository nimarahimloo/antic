"use client";

import { OptimizedImage } from "@/components/ui/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { motion, type Variants } from "framer-motion";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { useMounted } from "@/hooks/useMounted";
import { useCurtainCategories, type Category } from "@/hooks/useCurtainCategories";
import { getRootCategories, parseSubs } from "@/lib/categoryTree";
import { autoplayRailStep, scrollRailBy } from "@/lib/rtl-scroll";

const AUTO_PLAY_INTERVAL_MS = 3000;
const CARD_GAP_PX = 16;

/** RTL-first category rail under the hero. Auto-plays every three seconds
 *  with a gentle entrance animation; pauses on hover, focus, drag, or when
 *  the visitor explicitly stops it. Manual scroll and arrows always work. */
export default function CategoryCarousel({
  initialCategories,
}: {
  initialCategories?: Category[];
} = {}) {
  const { categories: allCats, loading, error, reload } = useCurtainCategories({
    catalogOnly: true,
    initialData: initialCategories,
  });

  const categories = useMemo(() => {
    const roots = getRootCategories(allCats, { includeSpace: false });
    const flat: Array<{
      slug: string;
      name: string;
      image: string | null;
      isSub?: boolean;
      parentSlug?: string;
      subCount?: number;
    }> = [];
    for (const root of roots) {
      const subs = parseSubs(root.subcategories);
      flat.push({
        slug: root.slug,
        name: root.name,
        image: root.image || null,
        subCount: subs.length,
      });
      for (const sub of subs) {
        flat.push({
          slug: sub.slug,
          name: sub.name,
          image: null,
          isSub: true,
          parentSlug: root.slug,
        });
      }
    }
    return flat;
  }, [allCats]);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
    pointerId: null as number | null,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isAutoPlayPaused, setIsAutoPlayPaused] = useState(false);
  const [scrollState, setScrollState] = useState({ prev: false, next: true });
  const prefersReducedMotion = useReducedMotionSafe();
  const mounted = useMounted();
  const scrollerId = "category-rail-scroller";

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const pos = Math.abs(el.scrollLeft);
    setScrollState({ prev: pos > 4, next: pos < max - 4 });
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener("resize", updateScrollState);
    return () => window.removeEventListener("resize", updateScrollState);
  }, [updateScrollState, categories.length]);

  const shouldAutoPlay =
    !prefersReducedMotion &&
    !isAutoPlayPaused &&
    !isHovered &&
    !isFocused &&
    !isDragging &&
    categories.length > 0;

  // Auto-play: advance one card every three seconds while the rail is idle.
  useEffect(() => {
    if (!shouldAutoPlay) return;
    const el = scrollerRef.current;
    if (!el) return;

    const timer = window.setInterval(() => {
      const card = el.querySelector<HTMLElement>("[data-card]");
      const step = (card?.offsetWidth ?? 176) + CARD_GAP_PX;
      autoplayRailStep(el, step);
    }, AUTO_PLAY_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [shouldAutoPlay, categories.length]);

  const scrollByDir = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-card]");
    const step = (card?.offsetWidth ?? 176) + CARD_GAP_PX;
    scrollRailBy(el, dir, step, true);
  };

  const onPointerDown = (event: React.PointerEvent) => {
    const el = scrollerRef.current;
    if (!el) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragRef.current = {
      active: true,
      startX: event.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
      pointerId: event.pointerId,
    };
    setIsDragging(true);
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const el = scrollerRef.current;
    if (!el || !dragRef.current.active) return;
    const dx = event.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 4) dragRef.current.moved = true;
    el.scrollLeft = dragRef.current.scrollLeft - dx;
  };

  const endDrag = () => {
    const el = scrollerRef.current;
    if (!el || !dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);
    try {
      if (dragRef.current.pointerId != null) {
        el.releasePointerCapture(dragRef.current.pointerId);
      }
    } catch {
      /* ignore */
    }
  };

  const onClickCapture = (event: React.MouseEvent) => {
    if (dragRef.current.moved) {
      event.preventDefault();
      event.stopPropagation();
      dragRef.current.moved = false;
    }
  };

  const cardVariants: Variants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 12 },
    visible: (index: number) => ({
      opacity: 1,
      y: 0,
      transition: prefersReducedMotion
        ? { duration: 0 }
        : {
            type: "spring",
            damping: 22,
            stiffness: 300,
            delay: Math.min(index, 8) * 0.05,
          },
    }),
    hover: {
      scale: 1.02,
      transition: { type: "spring", stiffness: 320, damping: 24 },
    },
  };

  if (loading && !categories.length) {
    return (
      <section className="ds-section ds-section--tight" aria-busy="true">
        <div className="ds-container flex gap-4 overflow-hidden">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-[15rem] w-[11.25rem] shrink-0 animate-pulse rounded-2xl bg-secondary/40 sm:h-64 sm:w-[13rem] md:h-72 md:w-[14rem]"
            />
          ))}
        </div>
      </section>
    );
  }

  if (!categories.length && error) {
    return (
      <section
        className="ds-section ds-section--tight ds-section--line"
        aria-labelledby="category-rail-heading"
      >
        <div className="ds-container">
          <p className="ds-eyebrow">کاتالوگ</p>
          <h2 id="category-rail-heading" className="ds-title mt-2">
            دسته‌بندی <span className="text-gold-gradient">پرده‌ها</span>
          </h2>
          <div className="ds-empty mt-6" role="alert">
            <p className="font-display text-base font-bold text-foreground">
              بارگذاری دسته‌بندی‌ها انجام نشد.
            </p>
            <p className="ds-body text-muted-foreground">
              اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.
            </p>
            <button
              type="button"
              onClick={() => reload(true)}
              className="ds-btn ds-btn--outline ds-btn--sm mt-1"
            >
              دوباره تلاش کنید
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!categories.length) return null;

  return (
    <section
      className="ds-section ds-section--tight ds-section--line"
      aria-labelledby="category-rail-heading"
    >
      <div className="ds-container">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="ds-eyebrow">کاتالوگ</p>
            <h2 id="category-rail-heading" className="ds-title mt-2">
              دسته‌بندی <span className="text-gold-gradient">پرده‌ها</span>
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link href="/catalog" className="ds-arrow-link me-2 inline-flex">
              همه دسته‌ها
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            </Link>
            {mounted && !prefersReducedMotion ? (
              <button
                type="button"
                onClick={() => setIsAutoPlayPaused((paused) => !paused)}
                aria-label={
                  isAutoPlayPaused
                    ? "پخش حرکت خودکار دسته‌بندی‌ها"
                    : "توقف حرکت خودکار دسته‌بندی‌ها"
                }
                aria-pressed={isAutoPlayPaused}
                className="ds-icon-btn"
              >
                {isAutoPlayPaused ? (
                  <Play className="h-4 w-4" aria-hidden />
                ) : (
                  <Pause className="h-4 w-4" aria-hidden />
                )}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="relative">
        <div
          ref={scrollerRef}
          id={scrollerId}
          dir="rtl"
          tabIndex={0}
          role="region"
          aria-roledescription="carousel"
          aria-label="فهرست دسته‌بندی پرده‌ها"
          onScroll={updateScrollState}
          className="flex gap-3.5 overflow-x-auto no-scrollbar px-[var(--ds-gutter)] pb-5 pt-1 outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:gap-4"
          style={{ touchAction: "pan-y" }}
          onPointerEnter={() => setIsHovered(true)}
          onPointerLeave={() => {
            setIsHovered(false);
            endDrag();
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={onClickCapture}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        >
          {categories.map((category, index) => (
            <motion.div
              key={`${category.parentSlug || "root"}-${category.slug}`}
              data-card
              custom={index}
              initial="hidden"
              animate="visible"
              variants={cardVariants}
              whileHover={prefersReducedMotion ? undefined : "hover"}
              className={`group relative h-[15rem] w-[11.25rem] shrink-0 snap-start overflow-hidden rounded-2xl border bg-card shadow-sm transition-colors duration-300 hover:border-primary/50 sm:h-64 sm:w-[13rem] md:h-72 md:w-[14rem] lg:h-72 lg:w-[15rem] ${
                category.isSub ? "border-border/45" : "border-border/70"
              }`}
            >
              <Link
                href={
                  category.isSub && category.parentSlug
                    ? `/catalog/${encodeURIComponent(category.parentSlug)}/${encodeURIComponent(category.slug)}/`
                    : `/catalog/${encodeURIComponent(category.slug)}/`
                }
                draggable={false}
                aria-label={`مشاهده دسته ${category.name}`}
                className="relative block h-full w-full"
              >
                <div className="absolute inset-0 overflow-hidden bg-gradient-to-br from-secondary via-card to-background">
                  {category.image ? (
                    <OptimizedImage
                      src={category.image}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 180px, (max-width: 768px) 208px, (max-width: 1024px) 224px, 240px"
                      className="pointer-events-none object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none"
                    />
                  ) : null}
                  <div className="ds-scrim" />
                </div>

                <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
                  <span className="ds-num rounded-full border border-foreground/15 bg-background/55 px-2 py-1 text-xs text-foreground/80 backdrop-blur">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {category.isSub ? (
                    <span className="rounded-full border border-border/60 bg-background/60 px-2 py-1 font-body text-xs text-foreground/65 backdrop-blur">
                      زیردسته
                    </span>
                  ) : category.subCount ? (
                    <span className="rounded-full border border-border/60 bg-background/60 px-2 py-1 font-body text-xs text-foreground/65 backdrop-blur">
                      {category.subCount.toLocaleString("fa-IR")} زیردسته
                    </span>
                  ) : null}
                </div>

                <div className="absolute inset-x-0 bottom-0 p-3.5">
                  <h3 className="font-display text-sm font-bold leading-6 text-foreground sm:text-[0.95rem] md:text-base">
                    {category.name}
                  </h3>
                  <span className="mt-1 inline-flex min-h-7 items-center gap-1 font-body text-xs text-primary">
                    مشاهده مدل‌ها
                    <ChevronLeft
                      className="h-3 w-3 transition-transform duration-300 group-hover:-translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none"
                      aria-hidden
                    />
                  </span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>

        <div
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent transition-opacity duration-300 ${
            scrollState.prev ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background to-transparent transition-opacity duration-300 ${
            scrollState.next ? "opacity-100" : "opacity-0"
          }`}
        />
        <button
          type="button"
          onClick={() => scrollByDir(-1)}
          aria-label="دسته‌های قبلی"
          aria-controls={scrollerId}
          disabled={!scrollState.prev}
          className="ds-icon-btn absolute end-3 top-1/2 z-20 -mt-2 -translate-y-1/2 bg-background/85 shadow-lg backdrop-blur disabled:pointer-events-none disabled:opacity-40 sm:end-4"
        >
          <ChevronRight className="h-4 w-4 rotate-180" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => scrollByDir(1)}
          aria-label="دسته‌های بعدی"
          aria-controls={scrollerId}
          disabled={!scrollState.next}
          className="ds-icon-btn absolute start-3 top-1/2 z-20 -mt-2 -translate-y-1/2 bg-background/85 shadow-lg backdrop-blur disabled:pointer-events-none disabled:opacity-40 sm:start-4"
        >
          <ChevronLeft className="h-4 w-4 rotate-180" aria-hidden />
        </button>
      </div>
    </section>
  );
}
