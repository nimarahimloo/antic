/**
 * Shared route-level loading UI for the public segment.
 */
export default function PublicLoading() {
  return (
    <div className="bg-background" aria-busy="true" aria-live="polite">
      <div className="ds-hero min-h-[14rem]">
        <div className="ds-hero__veil" />
        <div className="ds-hero__content">
          <div className="ds-container">
            <div className="max-w-xl space-y-3 animate-pulse">
              <div className="h-3 w-24 rounded-full bg-primary/25" />
              <div className="h-9 w-64 max-w-full rounded-lg bg-secondary/70" />
              <div className="h-4 w-full max-w-md rounded bg-secondary/45" />
            </div>
          </div>
        </div>
      </div>
      <div className="ds-section">
        <div className="ds-container space-y-8 animate-pulse">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="ds-card aspect-[4/3] bg-secondary/35"
                style={{ animationDelay: `${i * 60}ms` }}
              />
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only">در حال بارگذاری…</span>
    </div>
  );
}
