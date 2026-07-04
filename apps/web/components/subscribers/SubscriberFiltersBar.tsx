import { Button } from "@/components/ui/button";
import SegmentDropdown from "@/components/subscribers/SegmentDropdown";

export default function SubscriberFiltersBar() {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-4">
      <input
        className="h-10 flex-1 rounded-full border border-border bg-surface-muted px-4 text-sm text-text placeholder:text-text-muted focus:outline-none"
        placeholder="Search subscribers by name or email"
      />
      <SegmentDropdown />
      <Button variant="secondary" size="sm">
        Filters
      </Button>
      <Button variant="outline" size="sm">
        Export
      </Button>
    </div>
  );
}
