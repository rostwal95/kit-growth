export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <div className="h-10 w-48 animate-pulse rounded-full bg-surface-muted" />
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((item) => (
          <div key={item} className="rounded-2xl border border-border bg-surface p-6">
            <div className="h-4 w-32 animate-pulse rounded-full bg-surface-muted" />
            <div className="mt-4 h-8 w-40 animate-pulse rounded-full bg-surface-muted" />
            <div className="mt-6 grid grid-cols-2 gap-4">
              {[0, 1].map((block) => (
                <div
                  key={`${item}-${block}`}
                  className="h-20 animate-pulse rounded-2xl bg-surface-muted"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
