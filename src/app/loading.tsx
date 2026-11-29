"use client";

export default function Loading() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center px-5 py-16" aria-live="polite" aria-busy="true">
      <div className="w-full max-w-3xl space-y-5">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
        <p className="text-center font-body text-sm text-muted-foreground">در حال بارگذاری صفحه…</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((item) => <div key={item} className="h-40 animate-pulse rounded-2xl bg-secondary/30" />)}
        </div>
      </div>
    </main>
  );
}
