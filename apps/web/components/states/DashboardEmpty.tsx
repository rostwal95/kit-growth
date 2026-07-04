import { Button } from "@/components/ui/button";

export default function DashboardEmpty() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-10 text-center">
      <div className="text-sm text-text-muted">No data yet</div>
      <h2 className="mt-3 text-2xl font-serif">Your dashboard is empty</h2>
      <p className="mt-2 text-sm text-text-muted">
        Start collecting subscribers and sending broadcasts to populate this view.
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <Button variant="outline" size="sm">
          Import subscribers
        </Button>
        <Button size="sm">Create landing page</Button>
      </div>
    </div>
  );
}
