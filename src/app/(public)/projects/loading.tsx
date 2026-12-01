export default function ProjectsLoading() {
  return (
    <div className="min-h-screen bg-background px-5 py-10 lg:px-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-10 w-52 animate-pulse rounded-lg bg-secondary/40" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-secondary/30" />
          ))}
        </div>
      </div>
    </div>
  );
}
