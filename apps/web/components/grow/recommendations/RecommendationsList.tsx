import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Recommendation } from "@/lib/api";

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const formatPercent = (value?: number | null) => {
  if (value == null) return "—";
  return `${value.toFixed(2)}%`;
};

const statusLabel = (status?: string | null) => {
  switch (status) {
    case "recommending_each_other":
      return "Recommending each other";
    case "not_recommending":
      return "Not recommending";
    case "paused":
      return "Paused";
    default:
      return "Recommending";
  }
};

const statusColor = (status?: string | null) => {
  switch (status) {
    case "recommending_each_other":
      return "border-success-border bg-success-soft text-success";
    case "not_recommending":
      return "border-border bg-surface-muted text-text-muted";
    case "paused":
      return "border-warning-border bg-warning-soft text-warning";
    default:
      return "border-border bg-accent text-primary";
  }
};

type RecommendationsListProps = {
  items: Recommendation[];
  onDelete?: (id: string) => void;
};

export default function RecommendationsList({
  items,
  onDelete,
}: RecommendationsListProps) {
  return (
    <div className="rounded-[10px] border border-border bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-muted/40 text-xs text-text-muted">
              <th className="px-6 py-3 font-medium">Creator</th>
              <th className="px-6 py-3 font-medium">Views</th>
              <th className="px-6 py-3 font-medium">Subscribers</th>
              <th className="px-6 py-3 font-medium">Conversion rate</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.id}
                className="border-b border-border last:border-0 hover:bg-surface-muted/40"
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-text">
                      {(item.name || "NA").slice(0, 2).toUpperCase()}
                    </div>
                    <span className="font-medium truncate max-w-[150px]">
                      {item.name || "Untitled"}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4 text-text-muted">
                  {numberFormatter.format(item.metrics?.views ?? 0)}
                </td>
                <td className="px-6 py-4 text-text-muted">
                  {numberFormatter.format(item.metrics?.subscribers ?? 0)}
                </td>
                <td className="px-6 py-4 text-text-muted">
                  {formatPercent(item.metrics?.conversion_rate ?? null)}
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-1 text-xs font-medium ${statusColor(item.status)}`}
                  >
                    {statusLabel(item.status)}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <span className="sr-only">
                          Actions for {item.name || "recommendation"}
                        </span>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>Edit</DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-red-600"
                        onClick={() => onDelete?.(item.id)}
                      >
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-6 py-10 text-center text-sm text-text-muted"
                >
                  No recommendations yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
