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

export type BroadcastFilters = {
  query: string;
  status: string;
  audience: string;
};

type BroadcastFiltersBarProps = {
  filters: BroadcastFilters;
  onChange: (filters: BroadcastFilters) => void;
  onExport: () => void;
};

const statusOptions = [
  "All",
  "Draft",
  "Scheduled",
  "Processing",
  "Published",
  "Failed",
];
const audienceOptions = ["All subscribers", "Segment", "Tag"];

export default function BroadcastFiltersBar({
  filters,
  onChange,
  onExport,
}: BroadcastFiltersBarProps) {
  return (
    <div className="relative z-30 flex flex-wrap items-center gap-2 rounded-[10px] border border-border bg-surface p-3 pointer-events-auto">
      <div className="relative min-w-64 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
        <Input
          value={filters.query}
          onChange={(event) =>
            onChange({ ...filters, query: event.target.value })
          }
          className="h-9 bg-surface-muted pl-9 text-sm"
          placeholder="Search subject or internal note"
          aria-label="Search broadcasts"
        />
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            type="button"
            className="bg-surface"
          >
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
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            type="button"
            className="bg-surface"
          >
            Audience: {filters.audience}
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {audienceOptions.map((option) => (
            <DropdownMenuItem
              key={option}
              onSelect={() => onChange({ ...filters, audience: option })}
              className="gap-2 rounded-md px-3 py-2"
            >
              <Check
                className={`size-3.5 ${filters.audience === option ? "opacity-100" : "opacity-0"}`}
                aria-hidden="true"
              />
              {option}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="outline" size="sm" type="button" onClick={onExport}>
        <Download className="size-3.5" aria-hidden="true" />
        Export
      </Button>
    </div>
  );
}
