"use client";

import { OptimizedImage } from "@/components/ui/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCurtainCategories, type Category } from "@/hooks/useCurtainCategories";
import { getRootCategories, parseSubs } from "@/lib/categoryTree";
import { autoplayRailStep, scrollRailBy } from "@/lib/rtl-scroll";

/** RTL-first category rail under the hero */
export default function CategoryCarousel({
  initialCategories,
}: {
  initialCategories?: Category[];
} = {}) {
  const { categories: allCats, loading } = useCurtainCategories({
    catalogOnly: true,
    initialData: initialCategories,
  });

  const categories = useMemo(() => {
    const roots = getRootCategories(allCats, { includeSpace: false });
    const flat: Array<{ slug: string; name: string; image: string | null; isSub?: boolean; parentSlug?: string }> = [];
    for (const root of roots) {
      flat.push({ slug: root.slug, name: root.name, image: root.image || null });
      for (const sub of parseSubs(root.subcategories)) {
        flat.push({ slug: sub.slug, name: sub.name, image: null, isSub: true, parentSlug: root.slug });
      }
    }
    return flat;
  }, [allCats]);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, startX: 0, scrollLeft: 0, moved: false, pointerId: null as number | null });
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [paused, setPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const pauseAuto = useCallback(() => {
    setPaused(true);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setPaused(false), 2500);
  }, []);

  useEffect(() => () => { if (resumeTimer.current) clearTimeout(resumeTimer.current); }, []);

  useEffect(() => {
    const element = scrollerRef.current;
    if (!categories.length || paused || !element) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    let isVisible = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const syncAutoplay = () => {
      if (timer) clearInterval(timer);
      timer = null;

      if (!isVisible || document.visibilityState !== "visible" || reducedMotion.matches || paused) {
        return;
      }

      timer = setInterval(() => {
        const current = scrollerRef.current;
        if (!current || dragRef.current.active) return;
        autoplayRailStep(current, 0.75);
      }, 24);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = Boolean(entry?.isIntersecting);
        syncAutoplay();
      },
      { rootMargin: "96px 0px" }
    );

    observer.observe(element);
    document.addEventListener("visibilitychange", syncAutoplay);
    reducedMotion.addEventListener("change", syncAutoplay);

    return () => {
      if (timer) clearInterval(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncAutoplay);
      reducedMotion.removeEventListener("change", syncAutoplay);
    };
  }, [categories.length, paused]);

  const scrollByDir = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    pauseAuto();
    const card = el.querySelector("[data-card]") as HTMLElement | null;
    const step = (card?.offsetWidth || 176) + 20;
    scrollRailBy(el, dir, step, true);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const el = scrollerRef.current;
    if (!el) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("a, [href]")) return;
    dragRef.current = { active: true, startX: e.clientX, scrollLeft: el.scrollLeft, moved: false, pointerId: e.pointerId };
    setIsDragging(true);
    pauseAuto();
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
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
    try { if (dragRef.current.pointerId != null) el.releasePointerCapture(dragRef.current.pointerId); } catch { /* ignore */ }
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
      <section className="ds-section !py-10" aria-busy="true">
        <div className="ds-container flex gap-5 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-44 w-44 shrink-0 animate-pulse rounded-2xl bg-secondary/40 lg:h-56 lg:w-56" />
          ))}
        </div>
      </section>
    );
  }

  if (!categories.length) return null;

  return (
    <section className="relative border-y border-secondary/30 bg-background py-10 lg:py-14" aria-labelledby="category-rail-heading">
      <div className="ds-container mb-6 flex items-end justify-between gap-4">
        <div className="min-w-0 text-start">
          <p className="ds-eyebrow">کاتالوگ</p>
          <h2 id="category-rail-heading" className="ds-title mt-1">دسته‌بندی پرده‌ها</h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => scrollByDir(-1)} aria-label="قبلی" className="flex h-11 w-11 items-center justify-center rounded-full border border-primary/40 bg-card text-primary transition-colors hover:bg-primary hover:text-primary-foreground">
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
          <button type="button" onClick={() => scrollByDir(1)} aria-label="بعدی" className="flex h-11 w-11 items-center justify-center rounded-full border border-primary/40 bg-card text-primary transition-colors hover:bg-primary hover:text-primary-foreground">
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        dir="rtl"
        className="flex cursor-grab gap-5 overflow-x-auto no-scrollbar px-5 active:cursor-grabbing lg:gap-6 lg:px-10"
        style={{ scrollBehavior: isDragging ? "auto" : undefined, touchAction: "pan-x" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
      >
        {categories.map((cat) => (
          <Link key={cat.slug} data-card href={`/catalog?category=${cat.slug}`} className="group relative h-44 w-44 shrink-0 overflow-hidden rounded-2xl border border-secondary/60 bg-card transition-all duration-500 hover:border-primary lg:h-56 lg:w-56" draggable={false}>
            {cat.image ? (
              <OptimizedImage
                src={cat.image}
                alt={cat.name}
                fill
                sizes="(max-width: 1024px) 176px, 224px"
                className="pointer-events-none h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-secondary/40">
                <span className="font-display text-sm font-bold text-muted-foreground">{cat.name}</span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 text-center">
              <h3 className="font-display text-sm font-bold text-foreground lg:text-lg">{cat.name}</h3>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
