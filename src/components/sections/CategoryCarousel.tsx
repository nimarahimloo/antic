"use client";

import { OptimizedImage } from "@/components/ui/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { useCurtainCategories, type Category } from "@/hooks/useCurtainCategories";
import { getRootCategories, parseSubs } from "@/lib/categoryTree";
import { scrollRailBy } from "@/lib/rtl-scroll";

/** RTL-first category rail under the hero. Responsive cards + touch targets. */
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
  const scrollerId = "category-rail-scroller";
  const [scrollState, setScrollState] = useState({ prev: false, next: true });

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

  const scrollByDir = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.querySelector("[data-card]") as HTMLElement | null;
    const step = (card?.offsetWidth || 160) + 16;
    scrollRailBy(el, dir, step, true);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const el = scrollerRef.current;
    if (!el) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Drag may start on a card link too; onClickCapture suppresses the
    // click when the pointer actually moved (see onClickCapture below).
    dragRef.current = {
      active: true,
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
      pointerId: e.pointerId,
    };
    setIsDragging(true);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const el = scrollerRef.current;
    if (!el || !dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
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

  const onClickCapture = (e: React.MouseEvent) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.moved = false;
    }
  };

  if (loading && !categories.length) {
    return (
      <section className="ds-section ds-section--tight" aria-busy="true">
        <div className="ds-container flex gap-4 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-52 w-40 shrink-0 animate-pulse rounded-2xl bg-secondary/40 sm:h-60 sm:w-48"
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
            دسته‌بندی پرده‌ها
          </h2>
          <div className="ds-empty mt-6" role="alert">
            <p className="font-display text-base font-bold text-foreground">بارگذاری دسته‌بندی‌ها انجام نشد.</p>
            <p className="ds-body text-muted-foreground">اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p>
            <button type="button" onClick={() => reload(true)} className="ds-btn ds-btn--outline ds-btn--sm mt-1">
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
              دسته‌بندی پرده‌ها
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link href="/catalog" className="ds-arrow-link me-2 inline-flex">
              همه دسته‌ها
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            </Link>
            <button
              type="button"
              onClick={() => scrollByDir(-1)}
              aria-label="دسته‌های قبلی"
              aria-controls={scrollerId}
              disabled={!scrollState.prev}
              className="ds-icon-btn disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => scrollByDir(1)}
              aria-label="دسته‌های بعدی"
              aria-controls={scrollerId}
              disabled={!scrollState.next}
              className="ds-icon-btn disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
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
          aria-label="فهرست دسته‌بندی پرده‌ها"
          onScroll={updateScrollState}
          className={`flex gap-3.5 overflow-x-auto no-scrollbar scroll-smooth px-[var(--ds-gutter)] pb-4 sm:gap-4 ${
            isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
          style={{ touchAction: "pan-x" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={onClickCapture}
        >
          {categories.map((cat, index) => (
            <Link
              key={`${cat.parentSlug || "root"}-${cat.slug}`}
              data-card
              href={`/catalog?category=${cat.slug}`}
              className={`group relative block shrink-0 snap-start overflow-hidden rounded-2xl border bg-card transition-colors duration-300 ${
                cat.isSub
                  ? "border-border/45 hover:border-primary/40"
                  : "border-border/70 hover:border-primary/55"
              } sm:h-64 sm:w-[13rem] md:h-72 md:w-[14rem] lg:h-72 lg:w-[15rem]`}
              draggable={false}
              aria-label={`مشاهده دسته ${cat.name}`}
            >
              <div className="aspect-[3/4] sm:aspect-[1] md:aspect-[4/5]">
                {cat.image ? (
                  <>
                    <OptimizedImage
                      src={cat.image}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 156px, (max-width: 1024px) 184px, 220px"
                      className="pointer-events-none h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                    />
                    <div className="ds-scrim" />
                  </>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-secondary via-card to-background" />
                )}
              </div>

              <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
                <span className="ds-num rounded-full border border-foreground/15 bg-background/55 px-2 py-1 text-xs text-foreground/80 backdrop-blur">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {cat.isSub ? (
                  <span className="rounded-full border border-border/60 bg-background/60 px-2 py-1 font-body text-xs text-foreground/65 backdrop-blur">
                    زیردسته
                  </span>
                ) : cat.subCount ? (
                  <span className="rounded-full border border-border/60 bg-background/60 px-2 py-1 font-body text-xs text-foreground/65 backdrop-blur">
                    {cat.subCount.toLocaleString("fa-IR")} زیردسته
                  </span>
                ) : null}
              </div>

              <div className="absolute inset-x-0 bottom-0 p-3.5">
                <h3 className="font-display text-sm font-bold leading-6 text-foreground sm:text-[0.95rem] md:text-base">
                  {cat.name}
                </h3>
                <span className="mt-1 inline-flex min-h-7 items-center gap-1 font-body text-xs text-primary">
                  مشاهده مدل‌ها
                  <ChevronLeft
                    className="h-3 w-3 transition-transform duration-300 group-hover:-translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </div>
            </Link>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background to-transparent" />
      </div>
    </section>
  );
}
