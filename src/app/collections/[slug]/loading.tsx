export default function CollectionDetailLoading() {
  return (
    <div className="min-h-dvh bg-background px-5 py-8 lg:px-10 lg:py-12" aria-busy="true">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="h-4 w-56 max-w-full animate-pulse rounded bg-secondary/40" />
        <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
          <div className="space-y-4 py-3">
            <div className="h-3 w-20 animate-pulse rounded bg-primary/25" />
            <div className="h-10 w-64 max-w-full animate-pulse rounded-lg bg-secondary/50" />
            <div className="h-4 w-full max-w-lg animate-pulse rounded bg-secondary/35" />
            <div className="h-4 w-4/5 max-w-lg animate-pulse rounded bg-secondary/30" />
          </div>
          <div className="aspect-[4/3] animate-pulse rounded-2xl border border-secondary/50 bg-secondary/30" />
        </div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-10 w-24 animate-pulse rounded-full bg-secondary/35" />
          ))}
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="aspect-[4/3] animate-pulse rounded-2xl bg-secondary/30" />
          ))}
        </div>
      </div>
      <span className="sr-only" role="status">در حال باز شدن جزئیات مجموعه…</span>
    </div>
  );
}
