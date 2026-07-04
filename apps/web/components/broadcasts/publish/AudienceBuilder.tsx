"use client";

import { Users } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Segment, Tag } from "@/lib/api";

type AudienceBuilderProps = {
  audienceType: "all" | "segment" | "tag";
  onAudienceTypeChange: (value: "all" | "segment" | "tag") => void;
  segments: Segment[];
  tags: Tag[];
  selectedId: string | null;
  onSelectedIdChange: (value: string | null) => void;
  estimatedCount: number | null;
};

export default function AudienceBuilder({
  audienceType,
  onAudienceTypeChange,
  segments,
  tags,
  selectedId,
  onSelectedIdChange,
  estimatedCount,
}: AudienceBuilderProps) {
  return (
    <div className="space-y-6 rounded-xl border border-border bg-surface p-6">
      <div className="flex items-center gap-2 border-b border-border pb-4">
        <Users className="h-5 w-5 text-text-muted" />
        <h3 className="font-semibold text-text">Who should receive this broadcast?</h3>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <RadioGroup value={audienceType} onValueChange={(value) => onAudienceTypeChange(value as "all" | "segment" | "tag")}>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="all" id="all" />
              <Label htmlFor="all">All Subscribers</Label>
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

        {audienceType !== "all" && (
          <div className="pl-6">
            <div className="text-sm text-text-muted mb-2">
              Choose {audienceType === "segment" ? "a segment" : "a tag"} to target.
            </div>
            <Select value={selectedId ?? ""} onValueChange={(value) => onSelectedIdChange(value || null)}>
              <SelectTrigger className="h-9 w-full max-w-sm">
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
      
      <div className="flex items-center justify-between rounded-md bg-surface-muted p-3">
        <span className="text-sm font-medium text-text-muted">Estimated Recipients</span>
        <span className="text-lg font-bold text-text">{estimatedCount ?? "—"}</span>
      </div>
    </div>
  );
}
