/** Segment loading for /contact. */
export default function ContactLoading() {
  return (
    <div className="bg-background" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-7xl px-5 py-12 lg:px-10 lg:py-16">
        <div className="mx-auto max-w-xl space-y-3 animate-pulse text-center">
          <div className="mx-auto h-3 w-16 rounded-full bg-primary/25" />
          <div className="mx-auto h-9 w-40 rounded-lg bg-secondary/50" />
          <div className="mx-auto h-4 w-full max-w-sm rounded bg-secondary/35" />
        </div>
        <div className="mx-auto mt-10 grid max-w-4xl gap-6 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-3xl bg-secondary/30" />
          <div className="space-y-4 animate-pulse">
            <div className="h-12 rounded-xl bg-secondary/35" />
            <div className="h-12 rounded-xl bg-secondary/35" />
            <div className="h-28 rounded-xl bg-secondary/25" />
            <div className="h-12 rounded-full bg-primary/20" />
          </div>
        </div>
      </div>
      <span className="sr-only">در حال بارگذاری تماس…</span>
    </div>
  );
}
