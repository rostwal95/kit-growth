"use client";

import { Users } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Segment, Tag } from "@/lib/api";

type AudienceBuilderProps = {
  audienceType: "" | "all" | "segment" | "tag";
  onAudienceTypeChange: (value: "all" | "segment" | "tag") => void;
  segments: Segment[];
  tags: Tag[];
  selectedId: string | null;
  onSelectedIdChange: (value: string | null) => void;
  recipientCount: number | null;
};

export default function AudienceBuilder({
  audienceType,
  onAudienceTypeChange,
  segments,
  tags,
  selectedId,
  onSelectedIdChange,
  recipientCount,
}: AudienceBuilderProps) {
  return (
    <div className="space-y-6 rounded-xl border border-border bg-surface p-6">
      <div className="flex items-center gap-2 border-b border-border pb-4">
        <Users className="h-5 w-5 text-text-muted" />
        <h3 className="font-semibold text-text">
          Who should receive this broadcast?
        </h3>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <RadioGroup
            aria-label="Broadcast recipients"
            value={audienceType}
            onValueChange={(value) =>
              onAudienceTypeChange(value as "all" | "segment" | "tag")
            }
          >
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="all" id="all" />
              <Label htmlFor="all">All active subscribers</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="segment" id="segment" />
              <Label htmlFor="segment">Segment</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="tag" id="tag" />
              <Label htmlFor="tag">Tag</Label>
            </div>
          </RadioGroup>
        </div>

        {(audienceType === "segment" || audienceType === "tag") && (
          <div className="pl-6">
            <div className="text-sm text-text-muted mb-2">
              Choose {audienceType === "segment" ? "a segment" : "a tag"} to
              target.
            </div>
            <Select
              value={selectedId ?? ""}
              onValueChange={(value) => onSelectedIdChange(value || null)}
            >
              <SelectTrigger
                aria-label={`Select ${audienceType}`}
                className="h-9 w-full max-w-sm"
              >
                <SelectValue placeholder={`Select ${audienceType}`} />
              </SelectTrigger>
              <SelectContent>
                {(audienceType === "segment" ? segments : tags).map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div aria-live="polite" className="flex items-center justify-between rounded-md bg-surface-muted p-3">
        <span className="text-sm font-medium text-text-muted">
          Eligible recipients
        </span>
        <span className="text-lg font-bold text-text">
          {recipientCount?.toLocaleString() ?? "—"}
        </span>
      </div>
    </div>
  );
}
