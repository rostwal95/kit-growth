import { Button } from "@/components/ui/button";

export default function GrowFiltersBar() {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-4">
      <input
        className="h-10 flex-1 rounded-full border border-border bg-surface-muted px-4 text-sm text-text placeholder:text-text-muted focus:outline-none"
        placeholder="Search pages or forms"
      />
      <Button variant="secondary" size="sm">
        All types
      </Button>
      <Button variant="secondary" size="sm">
        Status
      </Button>
      <Button variant="outline" size="sm">
        Export
      </Button>
    </div>
  );
}
