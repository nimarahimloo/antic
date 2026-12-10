"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import PageHero from "@/components/PageHero";

interface ProjectsListProps {
  categories?: Array<{ id: string; name: string; slug: string; image: string | null; description: string }>;
  categoriesError?: boolean;
}

export default function ProjectsList({ categories = [], categoriesError = false }: ProjectsListProps) {
  return (
    <div className="bg-background">
      <PageHero
        pageKey="projects"
        compact
        eyebrow="گالری"
        title="نمونه‌های اجرا"
        description="نمونه‌های اجراشدهٔ پرده آنتیک در فضاهای مسکونی، اداری و تجاری."
        breadcrumbs={[{ label: "نمونه‌های اجرا" }]}
      />

      <section className="ds-container ds-section--tight" aria-labelledby="projects-heading">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="projects-heading" className="ds-title text-base sm:text-lg">
            دسته‌های نمونه اجرا
          </h2>
          <span className="ds-meta" role="status" aria-live="polite">
            {categories.length.toLocaleString("fa-IR")} دسته
          </span>
        </div>

        {categoriesError ? (
          <div className="ds-empty" role="alert">
            <p className="font-display text-base font-bold text-foreground">بارگذاری دسته‌بندی‌ها انجام نشد.</p>
            <p className="ds-body text-muted-foreground">اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ds-btn ds-btn--outline ds-btn--sm mt-1"
            >
              دوباره تلاش کنید
            </button>
          </div>
        ) : !categories.length ? (
          <div className="ds-empty">
            <p className="ds-body text-muted-foreground">به‌زودی نمونه‌های جدید در این بخش قرار می‌گیرد.</p>
            <Link href="/catalog" className="ds-btn ds-btn--outline ds-btn--sm mt-1">
              مرور کاتالوگ
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3 lg:gap-6">
              {categories.map((category, index) => (
                <Link
                  key={category.slug}
                  href={`/projects/category/${encodeURIComponent(category.slug)}`}
                  className="group relative block aspect-[4/5] overflow-hidden rounded-2xl border border-border/70 bg-card transition-all duration-300 hover:border-primary/50 hover:shadow-[var(--ds-shadow-gold)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:aspect-[4/3]"
                >
                  {category.image ? (
                    <OptimizedImage
                      src={category.image}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                      priority={index < 2}
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-secondary via-card to-background" />
                  )}
                  <div className="ds-scrim" />
                  <span className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-foreground/15 bg-background/55 text-foreground/80 backdrop-blur transition-colors group-hover:border-primary/50 group-hover:text-primary">
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <div className="absolute inset-x-0 bottom-0 p-3.5 text-start sm:p-5">
                    <span className="hidden font-body text-xs tracking-[0.16em] text-primary/90 sm:block">
                      نمونه‌های اجراشده
                    </span>
                    <h3 className="font-display text-sm font-bold text-foreground sm:mt-1 sm:text-xl">
                      {category.name}
                    </h3>
                    {category.description ? (
                      <p className="mt-1 hidden line-clamp-2 font-body text-xs leading-6 text-foreground/65 sm:block">
                        {category.description}
                      </p>
                    ) : null}
                  </div>
                </Link>
              ))}
            </div>

            <div className="mt-10 flex justify-center sm:mt-12">
              <Link href="/catalog" className="ds-btn ds-btn--outline">
                مشاهده کاتالوگ مدل‌ها
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
