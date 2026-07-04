"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, LayoutTemplate, FileText, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type {
  GrowSortOption,
  GrowViewOption,
} from "@/components/grow/GrowContentControls";
import type { GrowContentItem } from "@/lib/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const typeLabels: Record<string, string> = {
  landing_page: "Landing page",
  form: "Form",
};

const typeIcons: Record<string, typeof LayoutTemplate> = {
  landing_page: LayoutTemplate,
  form: FileText,
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-US").format(value);

const formatPercent = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value / 100);

const formatStatus = (value: string) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : "Draft";

const buildEditHref = (item: GrowContentItem) => {
  if (item.type === "form") {
    return `/grow/forms/${item.id}/edit`;
  }
  return `/grow/landing-pages/${item.id}/edit`;
};

const updatedLabel = (value?: string | null) => {
  if (!value) {
    return "recently";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "recently";
  }
  return formatDistanceToNow(date, { addSuffix: true });
};

type GrowContentTableProps = {
  sort: GrowSortOption;
  view: GrowViewOption;
  items: GrowContentItem[];
  isLoading?: boolean;
  onDelete?: (item: GrowContentItem) => void;
};

export default function GrowContentTable({
  sort,
  view,
  items,
  isLoading = false,
  onDelete,
}: GrowContentTableProps) {
  const router = useRouter();

  const sortedItems = useMemo(() => {
    const next = [...items];
    if (sort === "alphabetical") {
      next.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === "most-subscribers") {
      next.sort((a, b) => b.subscribers - a.subscribers);
    } else {
      next.sort((a, b) => {
        const aTime = a.updated_at ? new Date(a.updated_at).getTime() : 0;
        const bTime = b.updated_at ? new Date(b.updated_at).getTime() : 0;
        return bTime - aTime;
      });
    }
    return next;
  }, [items, sort]);

  if (isLoading) {
    return (
      <div className="rounded-[10px] border border-border bg-surface px-6 py-12 text-center text-sm text-text-muted">
        Loading landing pages and forms...
      </div>
    );
  }

  if (sortedItems.length === 0) {
    return (
      <div className="rounded-[10px] border border-border bg-surface px-6 py-12 text-center text-sm text-text-muted">
        No landing pages or forms yet.
      </div>
    );
  }

  if (view === "list") {
    return (
      <div className="overflow-x-auto rounded-[10px] border border-border bg-surface">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-surface-muted text-left text-xs font-semibold text-text-muted">
            <tr>
              <th className="px-4 py-3">Content</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Subscribers</th>
              <th className="px-4 py-3">Conversion</th>
              <th className="px-4 py-3 text-right">Actions</th>
              <th className="px-4 py-3 text-right">Updated</th>
            </tr>
          </thead>
          <tbody>
            {sortedItems.map((item) => (
              <tr
                key={item.id}
                className="border-t border-border hover:bg-surface-muted/40 cursor-pointer"
                onClick={() => router.push(buildEditHref(item))}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    router.push(buildEditHref(item));
                  }
                }}
                tabIndex={0}
                aria-label={`Edit ${item.name}`}
              >
                <td className="px-4 py-4">
                  <div className="font-medium">{item.name}</div>
                  <div className="text-xs text-text-muted">
                    Capture experience
                  </div>
                </td>
                <td className="px-4 py-4 text-text-muted">
                  {typeLabels[item.type] || "Content"}
                </td>
                <td className="px-4 py-4">
                  <span className="rounded-full border border-border px-3 py-1 text-xs text-text-muted">
                    {formatStatus(item.status)}
                  </span>
                </td>
                <td className="px-4 py-4 font-medium">
                  {formatNumber(item.subscribers)}
                </td>
                <td className="px-4 py-4 font-medium">
                  {formatPercent(item.conversion_rate)}
                </td>
                <td className="px-4 py-4 text-right">
                  {onDelete ? (
                    <button
                      type="button"
                      className="text-xs font-medium text-danger hover:underline"
                      onClick={(event) => {
                        event.stopPropagation();
                        const label =
                          item.type === "form" ? "form" : "landing page";
                        if (window.confirm(`Delete this ${label}?`)) {
                          onDelete?.(item);
                        }
                      }}
                    >
                      Delete
                    </button>
                  ) : null}
                </td>
                <td className="px-4 py-4 text-right text-text-muted">
                  Updated {updatedLabel(item.updated_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {sortedItems.map((item) => {
        const Icon = typeIcons[item.type] || LayoutTemplate;
        return (
          <div
            onClick={() => router.push(buildEditHref(item))}
            key={item.id}
            className="group relative flex flex-col justify-between overflow-hidden rounded-[10px] border border-border bg-surface px-5 py-4 transition-colors hover:border-text-muted/60 cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25"
            role="link"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                router.push(buildEditHref(item));
              }
            }}
            aria-label={`Edit ${item.name}`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-text-muted" />
                <h3 className="text-sm font-medium leading-tight line-clamp-2">
                  {item.name}
                </h3>
              </div>
              {onDelete ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      className="text-text-muted hover:text-text"
                      type="button"
                      aria-label={`Actions for ${item.name}`}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <DropdownMenuItem
                      className="text-danger"
                      onSelect={(event) => {
                        event.preventDefault();
                        const label =
                          item.type === "form" ? "form" : "landing page";
                        if (window.confirm(`Delete this ${label}?`)) {
                          onDelete?.(item);
                        }
                      }}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>

            <div className="mt-5">
              <div className="text-xs font-medium text-text-muted">
                Total Subscribers
              </div>
              <div className="mt-1 text-2xl font-semibold">
                {formatNumber(item.subscribers)}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-3">
              <div>
                <div className="text-xs font-medium text-text-muted">
                  Last 90 days
                </div>
                <div className="mt-1 text-[11px] font-medium text-text-muted">
                  Visitors
                </div>
                <div className="text-sm font-semibold">
                  {formatNumber(item.visitors)}
                </div>
              </div>
              <div className="pt-4">
                <div className="text-[11px] font-medium text-text-muted">
                  Subscribers
                </div>
                <div className="text-sm font-semibold">
                  {formatNumber(item.subscribers)}
                </div>
              </div>
              <div className="pt-4">
                <div className="text-[11px] font-medium text-text-muted">
                  Conversion Rate
                </div>
                <div className="text-sm font-semibold">
                  {formatPercent(item.conversion_rate)}
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-text-muted">
              <span>{formatStatus(item.status)}</span>
              <span>Updated {updatedLabel(item.updated_at)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
