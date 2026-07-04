export default function LandingPagesFormsLoading() {
  return (
    <div className="space-y-6">
      <div className="h-10 w-64 animate-pulse rounded-full bg-surface-muted" />
      <div className="h-56 animate-pulse rounded-2xl border border-border bg-surface" />
      <div className="h-12 animate-pulse rounded-2xl border border-border bg-surface" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="h-48 animate-pulse rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>
    </div>
  );
}
