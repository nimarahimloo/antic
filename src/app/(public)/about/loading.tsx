/** Segment loading for /about — hero + content blocks. */
export default function AboutLoading() {
  return (
    <div className="bg-background" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-7xl px-5 py-12 lg:px-10 lg:py-16">
        <div className="mx-auto max-w-2xl space-y-4 animate-pulse text-center">
          <div className="mx-auto h-3 w-20 rounded-full bg-primary/25" />
          <div className="mx-auto h-10 w-48 max-w-full rounded-lg bg-secondary/50" />
          <div className="mx-auto h-4 w-full max-w-md rounded bg-secondary/35" />
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-secondary/30" />
          ))}
        </div>
        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          <div className="h-48 animate-pulse rounded-2xl bg-secondary/25" />
          <div className="space-y-3 animate-pulse">
            <div className="h-4 w-3/4 rounded bg-secondary/40" />
            <div className="h-4 w-full rounded bg-secondary/30" />
            <div className="h-4 w-5/6 rounded bg-secondary/30" />
          </div>
        </div>
      </div>
      <span className="sr-only">در حال بارگذاری درباره ما…</span>
    </div>
  );
}
