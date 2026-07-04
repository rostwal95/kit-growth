"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

type TemplateSidebarProps = {
  categories: string[];
  selectedCategories: string[];
  onToggleCategory: (category: string) => void;
  title?: string;
};

export default function TemplateSidebar({
  categories,
  selectedCategories,
  onToggleCategory,
  title = "FILTER BY CATEGORY",
}: TemplateSidebarProps) {
  return (
    <aside className="h-fit rounded-[10px] border border-border bg-surface p-4">
      <div>
        <div className="mb-3 text-xs font-semibold text-text-muted">
          {title}
        </div>
        <div className="space-y-1">
          {categories.map((category) => {
            const isSelected = selectedCategories.includes(category);
            return (
              <button
                type="button"
                key={category}
                aria-pressed={isSelected}
                onClick={() => onToggleCategory(category)}
                className="flex min-h-9 w-full items-center gap-3 rounded-md px-2 text-left text-sm text-text-muted transition hover:bg-surface-muted hover:text-text focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25"
              >
                <span
                  className={cn(
                    "flex size-4 items-center justify-center rounded border",
                    isSelected
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-surface",
                  )}
                >
                  {isSelected && (
                    <Check
                      className="size-3"
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className={isSelected ? "font-medium text-text" : ""}>
                  {category}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
