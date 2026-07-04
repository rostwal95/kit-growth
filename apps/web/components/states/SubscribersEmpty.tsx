import { Button } from "@/components/ui/button";

export default function SubscribersEmpty() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-10 text-center">
      <div className="text-sm text-text-muted">No subscribers yet</div>
      <h2 className="mt-3 text-2xl font-serif">Start your list</h2>
      <p className="mt-2 text-sm text-text-muted">
        Create a landing page or import your existing subscribers.
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <Button variant="outline" size="sm">
          Import list
        </Button>
        <Button size="sm">Create landing page</Button>
      </div>
    </div>
  );
}
