"use client";

import ProductCard from "@/components/ProductCard";

interface Product {
  id: string;
  slug: string;
  name: string;
  [key: string]: unknown;
}

interface ProductGridProps {
  products: Product[];
  loading?: boolean;
  emptyMessage?: string;
  emptyHint?: string;
  emptyAction?: { label: string; onAction: () => void };
  onLoadMore?: () => Promise<void>;
  loadingMore?: boolean;
}

export default function ProductGrid({
  products,
  loading,
  emptyMessage,
  emptyHint,
  emptyAction,
  onLoadMore,
  loadingMore,
}: ProductGridProps) {
  if (loading && !products?.length) {
    return (
      <>
        <p className="sr-only" role="status">در حال بارگذاری محصولات…</p>
        <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl border border-border/60 bg-card" />
          ))}
        </div>
      </>
    );
  }

  if (!products?.length) {
    return emptyMessage ? (
      <div className="rounded-2xl border border-secondary/60 bg-card p-12 text-center">
        <p className="font-display text-lg font-bold text-foreground">{emptyMessage}</p>
        {emptyHint ? <p className="mt-2 font-body text-sm text-muted-foreground">{emptyHint}</p> : null}
        {emptyAction ? (
          <button type="button" onClick={emptyAction.onAction} className="ds-btn ds-btn--outline ds-btn--sm mt-4">
            {emptyAction.label}
          </button>
        ) : null}
      </div>
    ) : null;
  }

  return (
    <div aria-busy={Boolean(loading)}>
      {loading && products.length > 0 && (
        <p className="mb-4 inline-flex items-center gap-2 font-body text-xs text-muted-foreground" role="status" aria-live="polite">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" aria-hidden="true" />
          در حال به‌روزرسانی محصولات…
        </p>
      )}
      <div className={`grid grid-cols-2 gap-3.5 transition-opacity sm:gap-5 md:grid-cols-3 lg:grid-cols-4 ${loading ? "opacity-65" : "opacity-100"}`}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
        {onLoadMore && (
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loading || loadingMore}
            className="ds-btn ds-btn--outline col-span-full mt-2 w-full"
          >
            {loadingMore ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" aria-hidden="true" />
                در حال بارگذاری…
              </>
            ) : (
              "بارگذاری بیشتر"
            )}
          </button>
        )}
      </div>
    </div>
  );
}
