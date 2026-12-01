export default function AdminLoading() {
  return (
    <div className="min-h-[50vh] space-y-6 p-6">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-secondary/40" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl bg-secondary/30" />
        ))}
      </div>
    </div>
  );
}
