export default function CatalogLoading() {
  return (
    <div className="min-h-screen bg-background px-5 py-10 lg:px-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-secondary/40" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-secondary/30" />
          ))}
        </div>
      </div>
    </div>
  );
}
