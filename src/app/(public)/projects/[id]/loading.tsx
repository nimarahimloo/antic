/** Segment loading for /projects/[id]. */
export default function ProjectDetailLoading() {
  return (
    <div className="min-h-screen bg-background px-5 py-10 lg:px-10" aria-busy="true">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="aspect-[16/10] animate-pulse rounded-3xl bg-secondary/30" />
        <div className="space-y-3 animate-pulse">
          <div className="h-8 w-2/3 max-w-md rounded-lg bg-secondary/50" />
          <div className="h-4 w-full rounded bg-secondary/30" />
          <div className="h-4 w-5/6 rounded bg-secondary/25" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="aspect-video animate-pulse rounded-2xl bg-secondary/25" />
          ))}
        </div>
      </div>
      <span className="sr-only">در حال بارگذاری پروژه…</span>
    </div>
  );
}
