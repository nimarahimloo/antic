"use client";

import { useShop, SORTS } from "@/hooks/useShop";
import ProductGrid from "@/components/ProductGrid";
import PageHero from "@/components/PageHero";
import { storeImage } from "@/lib/storeImage";
import { mediaUrl } from "@/lib/mediaUrl";
import { OptimizedImage } from "@/components/ui/image";
import { LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

const TILE_CLASS =
  "relative flex h-[5.5rem] w-28 shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-24 sm:w-36";

export default function ShopPage({
  initialCategories,
  initialProducts,
  initialNextCursor,
}: {
  initialCategories?: Array<{ id: string; name: string; slug: string; image: string | null; description?: string; visible?: boolean; order?: number }>;
  initialProducts?: Array<{ id: string; slug: string; name: string; description?: string; plainDescription?: string; image?: string; images?: string[]; categoryId?: string; visible?: boolean; ribbon?: string; sortOrder?: number; createdAt?: string; updatedAt?: string }>;
  initialNextCursor?: string | null;
} = {}) {
  const s = useShop({ pageSize: 24, initialCategories, initialProducts, initialNextCursor });
  const productCount = s.products?.length ?? 0;

  return (
    <div className="bg-background">
      <PageHero
        pageKey="shop"
        eyebrow="فروشگاه آنتیک"
        title="اکسسوری‌های پرده"
        description="فینیال، حاشیه، منگوله و جزئیاتی که پرده را کامل می‌کنند."
        breadcrumbs={[{ label: "فروشگاه" }]}
      />

      <section
        className="sticky top-[calc(var(--ds-header-h)+var(--ds-stories-h))] z-30 border-b border-border/60 bg-background/92 backdrop-blur-xl"
        aria-label="فیلتر دسته‌بندی محصولات"
      >
        <div className="ds-container py-3">
          <div
            className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar [mask-image:linear-gradient(to_right,transparent_0%,black_20%,black_80%,black_100%)] md:[mask-image:none]"
            role="group"
            aria-label="دسته‌بندی محصولات"
          >
            <button
              type="button"
              onClick={() => s.setActiveCategory(null)}
              aria-pressed={!s.activeCategory}
              className={cn(
                TILE_CLASS,
                !s.activeCategory
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border/70 text-muted-foreground hover:border-primary/50 hover:text-primary",
              )}
            >
              <LayoutGrid className="h-6 w-6" aria-hidden />
              <span className="mt-1.5 line-clamp-2 px-2 font-display text-sm font-bold leading-snug">همه</span>
            </button>

            {s.categories.map((c) => {
              const active = s.activeCategory?.id === c.id;
              const imgSrc = mediaUrl(storeImage(c.image as string | { image?: { url: string }; url?: string } | undefined | null) || "");
              return (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => s.setActiveCategory(c)}
                  aria-pressed={active}
                  className={cn(
                    TILE_CLASS,
                    active
                      ? "border-primary ring-2 ring-primary/30"
                      : "border-border/70 hover:border-primary/50",
                  )}
                  aria-label={c.name}
                >
                  {imgSrc ? (
                    <OptimizedImage
                      src={imgSrc}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 112px, 144px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="absolute inset-0 grid place-items-center bg-secondary/40" aria-hidden>
                      <LayoutGrid className="h-6 w-6 text-muted-foreground" aria-hidden />
                    </span>
                  )}
                  <span className="absolute inset-0 bg-gradient-to-t from-background/95 via-background/55 to-transparent" aria-hidden />
                  <span className="relative z-10 mt-auto w-full px-2 pb-2 font-display text-[13px] font-bold leading-snug line-clamp-2 text-foreground sm:text-sm sm:pb-2.5">
                    {c.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="ds-container ds-section--tight" id="products">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div className="ds-stack-sm">
            <p className="ds-eyebrow">محصولات</p>
            <h2 className="ds-title text-lg sm:text-xl">
              {s.activeCategory?.name || "همه اکسسوری‌ها"}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="ds-meta" aria-live="polite">
              {productCount.toLocaleString("fa-IR")} محصول
            </span>
            <div className="flex items-center gap-2">
              <label htmlFor="shop-sort" className="font-body text-xs text-muted-foreground">
                مرتب‌سازی
              </label>
              <select
                id="shop-sort"
                value={s.sort}
                onChange={(e) => s.setSort(e.target.value)}
                className="min-h-11 rounded-xl border border-border bg-card px-3 py-2 font-body text-sm text-foreground"
              >
                {Object.entries(SORTS).map(([value, option]) => (
                  <option key={value} value={value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {s.categoriesError ? (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4" role="alert">
            <p className="font-body text-sm text-foreground">
              بارگذاری دسته‌بندی‌ها انجام نشد. محصولات همچنان نمایش داده می‌شوند.
            </p>
            <button type="button" onClick={s.retryCategories} className="ds-btn ds-btn--outline ds-btn--sm">
              دوباره تلاش کنید
            </button>
          </div>
        ) : null}

        {s.error && !s.products?.length ? (
          <div className="rounded-2xl border border-destructive/40 bg-card p-10 text-center" role="alert">
            <p className="font-body text-sm text-destructive">{s.error}</p>
            <button type="button" onClick={s.retry} className="ds-btn ds-btn--outline ds-btn--sm mt-5">
              دوباره تلاش کنید
            </button>
          </div>
        ) : (
          <>
            {s.error && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4" role="alert">
                <p className="font-body text-sm text-destructive">{s.error}</p>
                <button
                  type="button"
                  onClick={() => void s.loadMore()}
                  disabled={!s.hasMore || s.loadingMore}
                  className="ds-btn ds-btn--outline ds-btn--sm border-destructive/40 text-destructive disabled:opacity-50"
                >
                  دوباره تلاش کنید
                </button>
              </div>
            )}
            <ProductGrid
              products={s.products ?? []}
              loading={s.loading}
              emptyMessage="در حال حاضر محصولی برای نمایش نیست."
              emptyHint={
                s.activeCategory
                  ? "دسته دیگری را انتخاب کنید یا همه محصولات را ببینید."
                  : "به‌زودی محصولات جدید اضافه می‌شوند."
              }
              emptyAction={
                s.activeCategory
                  ? { label: "نمایش همه اکسسوری‌ها", onAction: () => s.setActiveCategory(null) }
                  : undefined
              }
              onLoadMore={s.hasMore ? s.loadMore : undefined}
              loadingMore={s.loadingMore}
            />
          </>
        )}
      </section>
    </div>
  );
}
