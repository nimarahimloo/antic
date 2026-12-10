"use client";

import Link from "next/link";
import { useTransition } from "react";
import { LoaderCircle, ArrowLeft } from "lucide-react";
import { OptimizedImage } from "@/components/ui/image";
import PageHero from "@/components/PageHero";
import { useSearchParams, useRouter, usePathname } from "next/navigation";

interface ProjectsListProps {
  categories?: Array<{ id: string; name: string; slug: string; image: string | null; description: string }>;
  categoriesError?: boolean;
}

export default function ProjectsList({ categories = [], categoriesError = false }: ProjectsListProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { replace, refresh } = useRouter();
  const [isPending, startTransition] = useTransition();

  const activeCategory = searchParams.get("category") || undefined;

  const handleCategoryChange = (slug: string) => {
    const params = new URLSearchParams(searchParams);
    if (slug) params.set("category", slug);
    else params.delete("category");
    params.delete("subcategory");
    const query = params.toString();
    startTransition(() => replace(query ? `${pathname}?${query}` : pathname));
  };

  const filteredCategories = categories.filter((category) => !activeCategory || category.slug === activeCategory);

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

      <section className="ds-container ds-section--tight" aria-labelledby="projects-filter-heading">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="projects-filter-heading" className="ds-title text-base sm:text-lg">
            مرور بر اساس دسته
          </h2>
          <span className="ds-meta" role="status" aria-live="polite">
            {filteredCategories.length.toLocaleString("fa-IR")} دسته
          </span>
        </div>

        {categoriesError ? (
          <div className="ds-empty" role="alert">
            <p className="font-display text-base font-bold text-foreground">بارگذاری دسته‌بندی‌ها انجام نشد.</p>
            <p className="ds-body text-muted-foreground">اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p>
            <button type="button" onClick={() => refresh()} className="ds-btn ds-btn--outline ds-btn--sm mt-1">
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
            <div
              className="-mx-[var(--ds-gutter)] overflow-x-auto px-[var(--ds-gutter)] pb-2 no-scrollbar [mask-image:linear-gradient(to_left,black_88%,transparent)] md:mx-0 md:overflow-visible md:px-0 md:pb-0 md:[mask-image:none]"
              aria-busy={isPending}
            >
              <div className="flex min-w-fit gap-2 md:min-w-0 md:flex-wrap">
                <button
                  type="button"
                  onClick={() => handleCategoryChange("")}
                  aria-pressed={!activeCategory}
                  data-active={!activeCategory ? "true" : undefined}
                  className="ds-chip"
                >
                  همه
                </button>
                {categories.map((category) => (
                  <button
                    key={category.slug}
                    type="button"
                    onClick={() => handleCategoryChange(category.slug)}
                    aria-pressed={activeCategory === category.slug}
                    data-active={activeCategory === category.slug ? "true" : undefined}
                    className="ds-chip whitespace-nowrap"
                  >
                    {category.name}
                  </button>
                ))}
                {isPending && (
                  <span className="inline-flex min-h-10 items-center gap-2 px-2 font-body text-xs text-muted-foreground" role="status" aria-live="polite">
                    <LoaderCircle className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                    در حال به‌روزرسانی…
                  </span>
                )}
              </div>
            </div>

            {filteredCategories.length ? (
              <div
                className="mt-6 grid grid-cols-2 gap-3.5 transition-opacity sm:gap-5 lg:grid-cols-3 lg:gap-6"
                aria-busy={isPending}
                style={{ opacity: isPending ? 0.65 : 1 }}
              >
                {filteredCategories.map((category, index) => (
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
            ) : (
              <div className="flex flex-col items-center gap-3 py-12 text-center">
                <p className="font-body text-sm text-muted-foreground" role="status">
                  برای این دسته هنوز نمونه‌ای ثبت نشده است.
                </p>
                <Link href="/projects" className="ds-btn ds-btn--outline ds-btn--sm">
                  بازگشت به نمونه‌ها
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            )}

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
