/** Segment loading for /product/[slug]. */
export default function ProductDetailLoading() {
  return (
    <div className="min-h-screen bg-background px-5 py-10 lg:px-10" aria-busy="true">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2">
        <div className="aspect-square animate-pulse rounded-3xl bg-secondary/30" />
        <div className="space-y-4 animate-pulse">
          <div className="h-4 w-24 rounded bg-primary/20" />
          <div className="h-9 w-3/4 rounded-lg bg-secondary/50" />
          <div className="h-4 w-full rounded bg-secondary/30" />
          <div className="h-4 w-5/6 rounded bg-secondary/25" />
          <div className="mt-8 h-12 w-full rounded-full bg-primary/20" />
        </div>
      </div>
      <span className="sr-only">در حال بارگذاری محصول…</span>
    </div>
  );
}
