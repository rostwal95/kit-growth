"use client";

import { Check, ChevronDown, Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type FormsFilters = {
  query: string;
  status: string;
  placement: string;
};

type FormsFiltersBarProps = {
  filters: FormsFilters;
  onChange: (filters: FormsFilters) => void;
  onExport: () => void;
};

const statusOptions = ["All", "Draft", "Published", "Archived"];
const placementOptions = ["All", "Inline", "Popup", "Slide in", "Sticky bar"];

export default function FormsFiltersBar({
  filters,
  onChange,
  onExport,
}: FormsFiltersBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-border bg-surface p-3">
      <div className="relative min-w-64 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
        <Input
          value={filters.query}
          onChange={(event) =>
            onChange({ ...filters, query: event.target.value })
          }
          className="h-9 bg-surface-muted pl-9 text-sm"
          placeholder="Search forms"
          aria-label="Search forms"
        />
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            Placement: {filters.placement}
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {placementOptions.map((option) => (
            <DropdownMenuItem
              key={option}
              onSelect={() => onChange({ ...filters, placement: option })}
              className="gap-2 rounded-md px-3 py-2"
            >
              <Check
                className={`size-3.5 ${filters.placement === option ? "opacity-100" : "opacity-0"}`}
                aria-hidden="true"
              />
              {option}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            Status: {filters.status}
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {statusOptions.map((option) => (
            <DropdownMenuItem
              key={option}
              onSelect={() => onChange({ ...filters, status: option })}
              className="gap-2 rounded-md px-3 py-2"
            >
              <Check
                className={`size-3.5 ${filters.status === option ? "opacity-100" : "opacity-0"}`}
                aria-hidden="true"
              />
              {option}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="outline" size="sm" onClick={onExport}>
        <Download className="size-3.5" aria-hidden="true" />
        Export
      </Button>
    </div>
  );
}
