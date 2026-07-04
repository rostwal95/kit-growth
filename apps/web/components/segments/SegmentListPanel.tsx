"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import SegmentEditorDialog from "@/components/segments/SegmentEditorDialog";
import type { Segment, Tag } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

export default function SegmentListPanel() {
  const [search, setSearch] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const repository = useMemo(
    () => createBrowserAppServices().audienceOrganization,
    [],
  );

  const loadSegments = useCallback(async () => {
    try {
      const data = await repository.listSegments();
      setSegments(data);
    } catch {
      setSegments([]);
    }
  }, [repository]);

  useEffect(() => {
    let active = true;
    void Promise.all([repository.listSegments(), repository.listTags()])
      .then(([nextSegments, nextTags]) => {
        if (!active) return;
        setSegments(nextSegments);
        setTags(nextTags);
      })
      .catch(() => {
        if (!active) return;
        setSegments([]);
        setTags([]);
      });
    return () => {
      active = false;
    };
  }, [repository]);

  const filteredSegments = segments.filter((seg) =>
    seg.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="flex h-full flex-col rounded-xl border border-border bg-surface shadow-sm">
      <div className="flex items-center justify-between border-b border-border p-4">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-text-muted" />
          <h2 className="font-semibold text-text">Segments</h2>
        </div>
        <Button size="sm" onClick={() => setIsDialogOpen(true)}>
          <Plus className="mr-2 h-3 w-3" />
          New Segment
        </Button>
      </div>

      <div className="p-4">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-text-muted" />
          <Input
            placeholder="Search segments..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-1 p-2">
          {filteredSegments.map((seg) => (
            <div
              key={seg.id}
              className="flex items-center justify-between rounded-md p-2 hover:bg-surface-muted group cursor-pointer"
            >
              <span className="text-sm font-medium text-text">{seg.name}</span>
              <Badge
                variant="secondary"
                className="text-xs font-normal text-text-muted group-hover:bg-white group-hover:text-text"
              >
                {seg.estimated_count ?? 0}
              </Badge>
            </div>
          ))}
          {filteredSegments.length === 0 && (
            <div className="p-4 text-center text-sm text-text-muted">
              No segments found.
            </div>
          )}
        </div>
      </ScrollArea>

      <SegmentEditorDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        tags={tags}
        onCreated={loadSegments}
      />
    </div>
  );
}
