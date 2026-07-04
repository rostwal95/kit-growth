import { Card } from "@/components/ui/card";
import type { SubscriberTag } from "@/lib/api";

type TagChipsProps = {
  tags?: SubscriberTag[];
};

export default function TagChips({ tags = [] }: TagChipsProps) {
  return (
    <Card className="p-6">
      <div className="text-sm text-text-muted">Tags</div>
      <div className="mt-4 flex flex-wrap gap-2">
        {tags.length === 0 ? (
          <span className="text-sm text-text-muted">No tags yet.</span>
        ) : tags.map((tag) => (
          <span
            key={tag.id}
            className="rounded-full bg-surface-muted px-3 py-1 text-xs text-text-muted"
          >
            {tag.name}
          </span>
        ))}
      </div>
    </Card>
  );
}
