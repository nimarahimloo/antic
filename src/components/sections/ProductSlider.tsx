"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Phone } from "lucide-react";
import { searchProducts } from "@/rest/store-catalog";
import { OptimizedImage } from "@/components/ui/image";
import { productImage } from "@/lib/storeImage";
import { SITE_PHONE_HREF } from "@/lib/siteContact";
import { autoplayRailStep, scrollRailBy } from "@/lib/rtl-scroll";

interface ProductSliderProps {
  /** Filters products explicitly assigned to a curtain catalog category. */
  curtainCategorySlug?: string;
  categoryName?: string;
}

export default function ProductSlider({ curtainCategorySlug, categoryName }: ProductSliderProps) {
  const [productsResult, setProductsResult] = useState<{
    queryKey: string;
    products: Record<string, unknown>[];
    error: string | null;
  } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const queryKey = JSON.stringify([curtainCategorySlug || "__featured__", retryCount]);
  const currentProductsResult = productsResult?.queryKey === queryKey ? productsResult : null;
  const products = currentProductsResult?.products ?? [];
  const loading = !currentProductsResult;
  const error = currentProductsResult?.error ?? null;
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, startX: 0, scrollLeft: 0, pointerId: null as number | null });
  const [paused, setPaused] = useState(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let alive = true;
    searchProducts({ limit: 16, curtainCategorySlug })
      .then((res) => {
        if (alive) {
          setProductsResult({
            queryKey,
            products: Array.isArray(res?.products) ? res.products : [],
            error: null,
          });
        }
      })
      .catch(() => {
        if (alive) setProductsResult({ queryKey, products: [], error: "بارگذاری محصولات مرتبط ناموفق بود." });
      });
    return () => {
      alive = false;
    };
  }, [curtainCategorySlug, queryKey]);

  const pauseAuto = useCallback(() => {
    setPaused(true);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setPaused(false), 2800);
  }, []);

  useEffect(() => () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
  }, []);

  useEffect(() => {
    const element = scrollerRef.current;
    if (!products.length || paused || !element) return;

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
        autoplayRailStep(current, 0.85);
      }, 28);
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
  }, [products.length, paused]);

  const scrollByDir = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    pauseAuto();
    scrollRailBy(el, dir, Math.min(320, el.clientWidth * 0.8), true);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const el = scrollerRef.current;
    // Preserve native horizontal touch scrolling and let product links receive
    // their clicks; mouse-drag remains available from the rail gap.
    if (!el || e.pointerType === "touch" || (e.target instanceof Element && e.target.closest("a, button"))) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragRef.current = { active: true, startX: e.clientX, scrollLeft: el.scrollLeft, pointerId: e.pointerId };
    el.setPointerCapture?.(e.pointerId);
    pauseAuto();
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const el = scrollerRef.current;
    if (!el || !dragRef.current.active) return;
    el.scrollLeft = dragRef.current.scrollLeft - (e.clientX - dragRef.current.startX);
  };

  const endDrag = () => {
    const el = scrollerRef.current;
    if (!el || !dragRef.current.active) return;
    dragRef.current.active = false;
    try {
      if (dragRef.current.pointerId != null) el.releasePointerCapture(dragRef.current.pointerId);
    } catch {
      /* ignore */
    }
  };

  if (!loading && !products.length && !error) return null;

  return (
    <section className="ds-section relative" aria-labelledby="product-rail-heading">
      <div className="ds-container">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 text-start">
            <p className="ds-eyebrow">فروشگاه</p>
            <h2 id="product-rail-heading" className="ds-title mt-1">
              {categoryName ? `محصولات مرتبط با ${categoryName}` : "محصولات منتخب"}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => scrollByDir(-1)} aria-label="قبلی" className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/40 bg-card text-primary transition-colors hover:bg-primary hover:text-primary-foreground">
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" onClick={() => scrollByDir(1)} aria-label="بعدی" className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/40 bg-card text-primary transition-colors hover:bg-primary hover:text-primary-foreground">
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <Link href="/shop" className="ms-2 inline-flex items-center gap-2 font-display text-sm font-bold text-primary">
              همه محصولات
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>

        <div
          ref={scrollerRef}
          dir="rtl"
          className="flex cursor-grab gap-5 overflow-x-auto pb-2 no-scrollbar active:cursor-grabbing"
          style={{ touchAction: "pan-x" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onMouseEnter={pauseAuto}
        >
          {error && (
            <div className="flex min-h-24 min-w-full flex-col items-center justify-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-center" role="alert">
              <p className="font-body text-sm text-destructive">{error}</p>
              <button
                type="button"
                onClick={() => setRetryCount((attempt) => attempt + 1)}
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-destructive/40 px-4 py-2 font-body text-sm font-bold text-destructive transition-colors hover:bg-destructive/10"
              >
                تلاش دوباره
              </button>
            </div>
          )}
          {!error && loading && [1, 2, 3, 4].map((i) => (
            <div key={i} className="w-56 shrink-0 overflow-hidden rounded-2xl border border-secondary/50 bg-card sm:w-64" aria-hidden="true">
              <div className="aspect-[4/5] animate-pulse bg-secondary/30" />
              <div className="space-y-3 p-4">
                <div className="h-4 w-4/5 animate-pulse rounded bg-secondary/30" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-secondary/20" />
              </div>
            </div>
          ))}
          {!error && !loading && products.map((p) => {
            const product = p as { id: string; slug: string; name: string };
            const img = productImage(p);
            return (
              <article key={product.id} className="group flex w-56 shrink-0 flex-col overflow-hidden rounded-2xl border border-secondary/60 bg-card sm:w-64">
                <Link href={`/product/${product.slug}`} className="relative aspect-[4/5] overflow-hidden bg-secondary/20">
                  {img ? (
                    <OptimizedImage
                      src={img}
                      alt={product.name}
                      fill
                      sizes="(max-width: 640px) 224px, 256px"
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center font-body text-xs text-muted-foreground">بدون تصویر</div>
                  )}
                </Link>
                <div className="flex flex-1 flex-col p-4 text-start">
                  <Link href={`/product/${product.slug}`}>
                    <h3 className="line-clamp-2 font-display text-sm font-bold leading-6 text-foreground">{product.name}</h3>
                  </Link>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                    <span className="font-body text-xs text-muted-foreground">ثبت سفارش تلفنی</span>
                    <a href={SITE_PHONE_HREF} className="inline-flex items-center gap-1.5 rounded-full border border-primary/50 bg-primary/10 px-3 py-1.5 font-display text-[11px] font-bold text-primary transition-colors hover:bg-primary hover:text-primary-foreground">
                      <Phone className="h-3.5 w-3.5" aria-hidden />
                      ثبت سفارش
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
