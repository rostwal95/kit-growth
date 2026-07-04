"use client";

import { useMemo, useState, ReactNode } from "react";
import SortAndViewToggle from "@/components/grow/SortAndViewToggle";
import CreateContentButton from "@/components/grow/CreateContentButton";
import GrowContentTable from "@/components/grow/GrowContentTable";
import type { GrowContentItem } from "@/lib/api";

export type GrowSortOption = "alphabetical" | "newest" | "most-subscribers";
export type GrowViewOption = "grid" | "list";

type GrowContentControlsProps = {
  children: ReactNode;
  items: GrowContentItem[];
  isLoading?: boolean;
  onDelete?: (item: GrowContentItem) => void;
};

export default function GrowContentControls({
  children,
  items,
  isLoading = false,
  onDelete,
}: GrowContentControlsProps) {
  const [sort, setSort] = useState<GrowSortOption>("alphabetical");
  const [view, setView] = useState<GrowViewOption>("grid");

  const controls = useMemo(
    () => ({
      sort,
      view,
      onSortChange: setSort,
      onViewChange: setView,
    }),
    [sort, view],
  );

  return (
    <>
      <div>
        {children}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-border pt-6">
          <div className="flex items-center gap-3">
            <SortAndViewToggle {...controls} />
            <CreateContentButton />
          </div>
        </div>
      </div>
      <div className="pt-6">
        <GrowContentTable
          sort={sort}
          view={view}
          items={items}
          isLoading={isLoading}
          onDelete={onDelete}
        />
      </div>
    </>
  );
}
