import { Button } from "@/components/ui/button";

export default function DashboardError() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-10 text-center">
      <div className="text-sm text-text-muted">Something went wrong</div>
      <h2 className="mt-3 text-2xl font-serif">We could not load the dashboard</h2>
      <p className="mt-2 text-sm text-text-muted">
        Refresh the page or try again in a few minutes.
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <Button variant="outline" size="sm">
          Contact support
        </Button>
        <Button size="sm">Retry</Button>
      </div>
    </div>
  );
}
