"use client";

import { Eye, LayoutTemplate } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export type TemplateItem = {
  id: number | string;
  name: string;
  category: string;
  image?: string | null;
};

type TemplateGridProps = {
  templates: TemplateItem[];
  onChoose?: (template: TemplateItem) => void;
  onPreview?: (template: TemplateItem) => void;
};

export default function TemplateGrid({
  templates,
  onChoose,
  onPreview,
}: TemplateGridProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {templates.map((template, index) => (
        <div
          key={template.id}
          className="group flex h-full flex-col overflow-hidden rounded-[10px] border border-border bg-surface transition-colors hover:border-text-muted/60"
        >
          <div className="relative h-40 w-full overflow-hidden border-b border-border bg-surface-muted">
            {template.image ? (
              <Image
                src={template.image}
                alt={`${template.name} preview`}
                fill
                sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
                loading={index < 3 ? "eager" : "lazy"}
                className="object-cover"
                unoptimized
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <LayoutTemplate
                  className="size-8 text-text-muted"
                  aria-hidden="true"
                />
              </div>
            )}
          </div>

          <div className="flex flex-1 flex-col p-5">
            <div className="text-xs font-medium text-text-muted">
              {template.category}
            </div>
            <h2 className="mt-1 text-sm font-bold text-text">
              {template.name}
            </h2>
            <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
              {onPreview && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onPreview(template)}
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                  Preview
                </Button>
              )}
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
