/** Segment loading for /collections/* (outside (public) group). */
export default function CollectionsLoading() {
  return (
    <div className="min-h-screen bg-background px-5 py-10 lg:px-10" aria-busy="true">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="space-y-3 animate-pulse">
          <div className="h-3 w-24 rounded-full bg-primary/25" />
          <div className="h-10 w-56 max-w-full rounded-lg bg-secondary/50" />
          <div className="h-4 w-full max-w-lg rounded bg-secondary/35" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-secondary/30" />
          ))}
        </div>
      </div>
      <span className="sr-only">در حال بارگذاری مجموعه…</span>
    </div>
  );
}
