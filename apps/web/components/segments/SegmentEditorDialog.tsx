"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import RuleBuilder from "@/components/segments/RuleBuilder";
import RulePreviewCount from "@/components/segments/RulePreviewCount";
import type { SegmentRule, SegmentRules, Tag } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

type SegmentEditorDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tags: Tag[];
  onCreated?: () => void;
};

const defaultRule: SegmentRule = {
  field: "email",
  op: "contains",
  value: "",
};

export default function SegmentEditorDialog({
  open,
  onOpenChange,
  tags,
  onCreated,
}: SegmentEditorDialogProps) {
  const [name, setName] = useState("");
  const [matchType, setMatchType] = useState<"all" | "any">("all");
  const [rules, setRules] = useState<SegmentRule[]>([defaultRule]);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const previewTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repository = useMemo(
    () => createBrowserAppServices().audienceOrganization,
    [],
  );

  const buildRulesPayload = useCallback(
    (): SegmentRules => ({
      op: matchType === "any" ? "or" : "and",
      children: rules,
    }),
    [matchType, rules],
  );

  const resetForm = () => {
    setName("");
    setMatchType("all");
    setRules([defaultRule]);
    setPreviewCount(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) resetForm();
    onOpenChange(nextOpen);
  };

  useEffect(() => {
    if (!open) return;
    if (previewTimeout.current) {
      clearTimeout(previewTimeout.current);
    }
    previewTimeout.current = setTimeout(async () => {
      setIsPreviewing(true);
      try {
        const result =
          await repository.previewSegmentRules(buildRulesPayload());
        setPreviewCount(result.estimated_count);
      } catch {
        setPreviewCount(null);
      } finally {
        setIsPreviewing(false);
      }
    }, 500);

    return () => {
      if (previewTimeout.current) {
        clearTimeout(previewTimeout.current);
      }
    };
  }, [buildRulesPayload, open, repository]);

  const handleCreate = async () => {
    if (!name.trim()) {
      toast.error("Enter a segment name");
      return;
    }
    setIsSaving(true);
    try {
      await repository.createSegment({
        name: name.trim(),
        rules: buildRulesPayload(),
      });
      toast.success("Segment created");
      handleOpenChange(false);
      onCreated?.();
    } catch {
      toast.error("Failed to create segment");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create Segment</DialogTitle>
          <DialogDescription>
            Group your subscribers based on specific criteria.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Segment Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Newsletter Subscribers"
            />
          </div>

          <div className="space-y-2">
            <Label>Filters</Label>
            <RuleBuilder
              matchType={matchType}
              onMatchTypeChange={setMatchType}
              rules={rules}
              onRulesChange={setRules}
              tags={tags}
            />
          </div>

          <RulePreviewCount count={previewCount} loading={isPreviewing} />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={isSaving}>
            {isSaving ? "Saving..." : "Create Segment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
