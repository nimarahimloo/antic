/** Segment loading for /curtain/[id]. */
export default function CurtainDetailLoading() {
  return (
    <div className="min-h-screen bg-background px-5 py-10 lg:px-10" aria-busy="true">
      <div className="mx-auto mb-6 h-4 w-64 max-w-full animate-pulse rounded bg-secondary/30" />
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2">
        <div className="aspect-[3/4] animate-pulse rounded-3xl bg-secondary/30" />
        <div className="space-y-4 animate-pulse rounded-3xl border border-secondary/40 p-6">
          <div className="h-4 w-20 rounded bg-primary/25" />
          <div className="h-8 w-2/3 rounded-lg bg-secondary/50" />
          <div className="grid grid-cols-2 gap-3 pt-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-16 rounded-lg bg-secondary/25" />
            ))}
          </div>
          <div className="mt-6 h-12 rounded-full bg-primary/20" />
        </div>
      </div>
      <span className="sr-only">در حال بارگذاری مدل پرده…</span>
    </div>
  );
}
