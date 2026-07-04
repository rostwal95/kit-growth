import { Check, ChevronDown, LayoutGrid, List } from "lucide-react";
import type {
  GrowSortOption,
  GrowViewOption,
} from "@/components/grow/GrowContentControls";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type SortAndViewToggleProps = {
  sort: GrowSortOption;
  view: GrowViewOption;
  onSortChange: (value: GrowSortOption) => void;
  onViewChange: (value: GrowViewOption) => void;
};

const sortOptions: Array<{ value: GrowSortOption; label: string }> = [
  { value: "alphabetical", label: "Alphabetical" },
  { value: "newest", label: "Newest" },
  { value: "most-subscribers", label: "Most subscribers" },
];

export default function SortAndViewToggle({
  sort,
  view,
  onSortChange,
  onViewChange,
}: SortAndViewToggleProps) {
  const sortLabel =
    sortOptions.find((option) => option.value === sort)?.label ?? "Sort";

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="sm">
            Sort: {sortLabel}
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {sortOptions.map((option) => (
            <DropdownMenuItem
              key={option.value}
              onSelect={() => onSortChange(option.value)}
              className="gap-2 rounded-md px-3 py-2"
            >
              <Check
                className={`size-3.5 ${sort === option.value ? "opacity-100" : "opacity-0"}`}
                aria-hidden="true"
              />
              {option.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <div
        className="flex items-center rounded-lg border border-border bg-surface p-0.5"
        role="group"
        aria-label="Content view"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="List view"
          aria-pressed={view === "list"}
          onClick={() => onViewChange("list")}
          className={
            view === "list" ? "bg-surface-muted text-text" : "text-text-muted"
          }
        >
          <List className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Grid view"
          aria-pressed={view === "grid"}
          onClick={() => onViewChange("grid")}
          className={
            view === "grid" ? "bg-surface-muted text-text" : "text-text-muted"
          }
        >
          <LayoutGrid className="size-4" />
        </Button>
      </div>
    </div>
  );
}
