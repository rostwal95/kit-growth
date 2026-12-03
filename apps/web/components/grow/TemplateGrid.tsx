"use client";

import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import TemplateArtwork from "@/components/grow/TemplateArtwork";

export type TemplateItem = {
  id: number | string;
  name: string;
  category: string;
  image?: string | null;
  document?: Record<string, unknown>;
};

type TemplateGridProps = {
  templates: TemplateItem[];
  onChoose?: (template: TemplateItem) => void;
};

export default function TemplateGrid({
  templates,
  onChoose,
}: TemplateGridProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {templates.map((template) => (
        <div
          key={template.id}
          className="group flex h-full flex-col overflow-hidden rounded-[10px] border border-border bg-surface transition-colors hover:border-text-muted/60"
        >
          <div className="relative h-40 w-full overflow-hidden border-b border-border bg-surface-muted">
            <TemplateArtwork {...template} />
          </div>

          <div className="flex flex-1 flex-col p-5">
            <div className="text-xs font-medium text-text-muted">
              {template.category}
            </div>
            <h2 className="mt-1 text-sm font-bold text-text">
              {template.name}
            </h2>
            <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Preview ${template.name}`}
                  >
                    <Eye className="size-3.5" aria-hidden="true" />
                    Preview
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>{template.name}</DialogTitle>
                    <DialogDescription>
                      {template.category} template preview
                    </DialogDescription>
                  </DialogHeader>
                  <div className="relative h-64 overflow-hidden rounded-lg border border-border">
                    <TemplateArtwork
                      {...template}
                      sizes="(min-width: 640px) 640px, 100vw"
                    />
                  </div>
                </DialogContent>
              </Dialog>
              <Button
                type="button"
                size="sm"
                onClick={() => onChoose?.(template)}
              >
                Choose
              </Button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
