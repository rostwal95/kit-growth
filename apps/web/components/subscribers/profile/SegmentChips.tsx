import { Card } from "@/components/ui/card";
import type { SubscriberSegment } from "@/lib/api";

type SegmentChipsProps = {
  segments?: SubscriberSegment[];
};

export default function SegmentChips({ segments = [] }: SegmentChipsProps) {
  const activeSegments = segments.filter((segment) => segment.member);
  return (
    <Card className="p-6">
      <div className="text-sm text-text-muted">Segments</div>
      <div className="mt-4 flex flex-wrap gap-2">
        {activeSegments.length === 0 ? (
          <span className="text-sm text-text-muted">No segments yet.</span>
        ) : (
          activeSegments.map((segment) => (
            <span
              key={segment.id}
              className="rounded-full border border-border px-3 py-1 text-xs text-text-muted"
            >
              {segment.name}
            </span>
          ))
        )}
      </div>
    </Card>
  );
}
