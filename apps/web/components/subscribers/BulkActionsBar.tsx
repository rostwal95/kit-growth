import { Button } from "@/components/ui/button";

export default function BulkActionsBar() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-muted px-4 py-3 text-sm">
      <div className="text-text-muted">0 selected</div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm">
          Add tag
        </Button>
        <Button variant="outline" size="sm">
          Remove tag
        </Button>
        <Button variant="outline" size="sm">
          Delete
        </Button>
      </div>
    </div>
  );
}
