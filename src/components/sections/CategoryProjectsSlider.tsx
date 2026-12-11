"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import type { RelatedProject } from "@/rest/store-catalog";
import { scrollRailBy } from "@/lib/rtl-scroll";

interface CategoryProjectsSliderProps {
  projects: RelatedProject[];
  categorySlug: string;
  subcategory?: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export default function CategoryProjectsSlider({
  projects,
  categorySlug,
  subcategory,
  loading = false,
  error = null,
  onRetry,
}: CategoryProjectsSliderProps) {
  const railRef = useRef<HTMLDivElement>(null);

  if (!loading && projects.length === 0 && !error) return null;

  const scroll = (direction: -1 | 1) => {
    const rail = railRef.current;
    if (rail) scrollRailBy(rail, direction, Math.min(360, rail.clientWidth * 0.8), true);
  };

  return (
    <section className="mt-12" aria-labelledby="category-projects-heading">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-body text-xs text-primary">نمونه‌های واقعی</p>
          <h2 id="category-projects-heading" className="mt-1 font-display text-xl font-bold text-foreground">
            پروژه‌های اجراشدهٔ این دسته
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => scroll(1)} aria-label="پروژه‌های بعدی" className="flex h-10 w-10 items-center justify-center rounded-full border border-secondary/60 bg-card text-foreground hover:border-primary hover:text-primary">
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" onClick={() => scroll(-1)} aria-label="پروژه‌های قبلی" className="flex h-10 w-10 items-center justify-center rounded-full border border-secondary/60 bg-card text-foreground hover:border-primary hover:text-primary">
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <Link href={`/projects/category/${encodeURIComponent(categorySlug)}${subcategory ? `/${encodeURIComponent(subcategory)}` : ""}`} className="ms-1 rounded-full border border-primary/40 px-3 py-2 font-body text-xs font-bold text-primary hover:bg-primary/10">
            همهٔ پروژه‌ها
          </Link>
        </div>
      </div>
      {error ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <p>{error}</p>
          {onRetry && <button type="button" onClick={onRetry} className="mt-2 rounded-lg border border-destructive/40 px-3 py-2 font-bold">دوباره تلاش کنید</button>}
        </div>
      ) : <div ref={railRef} dir="rtl" className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 no-scrollbar" role="region" aria-label="پروژه‌های اجراشدهٔ دسته">
        {loading
          ? [0, 1, 2].map((item) => <div key={item} className="aspect-[4/3] w-64 shrink-0 animate-pulse snap-start rounded-2xl border border-secondary/60 bg-secondary/30 sm:w-72" aria-hidden="true" />)
          : projects.map((project) => (
              <Link
                key={project.id}
                href={`/projects/${encodeURIComponent(project.id)}?catalogCategory=${encodeURIComponent(categorySlug)}${subcategory ? `&catalogSubcategory=${encodeURIComponent(subcategory)}` : ""}`}
                className="group relative aspect-[4/3] w-64 shrink-0 snap-start overflow-hidden rounded-2xl border border-secondary/60 bg-card sm:w-72"
              >
                {project.cover_image ? (
                  <OptimizedImage
                    src={project.cover_image}
                    alt={project.title}
                    fill
                    sizes="(max-width: 640px) 256px, 288px"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-secondary/70 via-secondary/30 to-card" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-start">
                  <span className="font-body text-xs text-primary-foreground/80">نمونه اجراشده</span>
                  <h3 className="mt-1 line-clamp-2 font-display text-base font-bold text-white">{project.title}</h3>
                  {project.subcategory && <p className="mt-1 line-clamp-1 font-body text-xs text-white/80">{project.subcategory}</p>}
                </div>
              </Link>
            ))}
      </div>}
    </section>
  );
}
