"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Plus, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { Tag as TagRecord } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

export default function TagListPanel() {
  const [search, setSearch] = useState("");
  const [tags, setTags] = useState<TagRecord[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const repository = useMemo(
    () => createBrowserAppServices().audienceOrganization,
    [],
  );

  const loadTags = useCallback(async () => {
    try {
      const data = await repository.listTags();
      setTags(data);
    } catch {
      setTags([]);
    }
  }, [repository]);

  useEffect(() => {
    let active = true;
    void repository
      .listTags()
      .then((data) => {
        if (active) setTags(data);
      })
      .catch(() => {
        if (active) setTags([]);
      });
    return () => {
      active = false;
    };
  }, [repository]);

  const handleCreateTag = async () => {
    if (!newTagName.trim()) {
      toast.error("Enter a tag name");
      return;
    }
    setIsSaving(true);
    try {
      await repository.createTag({ name: newTagName.trim() });
      toast.success("Tag created");
      setNewTagName("");
      setIsDialogOpen(false);
      await loadTags();
    } catch {
      toast.error("Failed to create tag");
    } finally {
      setIsSaving(false);
    }
  };

  const filteredTags = tags.filter((tag) =>
    tag.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="flex h-full flex-col rounded-xl border border-border bg-surface shadow-sm">
      <div className="flex items-center justify-between border-b border-border p-4">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-text-muted" />
          <h2 className="font-semibold text-text">Tags</h2>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setIsDialogOpen(true)}
        >
          <Plus className="mr-2 h-3 w-3" />
          New Tag
        </Button>
      </div>

      <div className="p-4">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-text-muted" />
          <Input
            placeholder="Search tags..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-1 p-2">
          {filteredTags.map((tag) => (
            <div
              key={tag.id}
              className="flex items-center justify-between rounded-md p-2 hover:bg-surface-muted group cursor-pointer"
            >
              <span className="text-sm font-medium text-text">{tag.name}</span>
              <Badge
                variant="secondary"
                className="text-xs font-normal text-text-muted group-hover:bg-white group-hover:text-text"
              >
                {tag.subscriber_count ?? 0}
              </Badge>
            </div>
          ))}
          {filteredTags.length === 0 && (
            <div className="p-4 text-center text-sm text-text-muted">
              No tags found.
            </div>
          )}
        </div>
      </ScrollArea>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create tag</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor="tag-name">Tag name</Label>
            <Input
              id="tag-name"
              placeholder="e.g. Newsletter"
              value={newTagName}
              onChange={(event) => setNewTagName(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateTag} disabled={isSaving}>
              {isSaving ? "Saving..." : "Create tag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
