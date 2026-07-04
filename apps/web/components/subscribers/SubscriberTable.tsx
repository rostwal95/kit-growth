"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, ChevronDown } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Filter } from "@/app/(app)/grow/subscribers/page";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Subscriber } from "@/lib/api";
import { toast } from "sonner";
import type { SubscriberRepository } from "@/lib/services/contracts";

const avatarColors = [
  "bg-blue-500",
  "bg-purple-500",
  "bg-green-500",
  "bg-yellow-500",
  "bg-red-500",
  "bg-indigo-500",
  "bg-teal-500",
];

interface SubscriberTableProps {
  activeTab?: string;
  filters?: Filter[];
  refreshKey?: number;
  repository: SubscriberRepository;
}

export default function SubscriberTable({
  activeTab = "net-new",
  filters = [],
  refreshKey = 0,
  repository,
}: SubscriberTableProps) {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkRefresh, setBulkRefresh] = useState(0);
  const perPage = 10;

  const effectiveQuery = useMemo(() => {
    if (query.trim().length > 0) return query.trim();
    const filterValue = filters.find((filter) => filter.value)?.value;
    return filterValue?.trim() || "";
  }, [filters, query]);

  useEffect(() => {
    const fetchSubscribers = async () => {
      setIsLoading(true);
      try {
        const response = await repository.list({
          status: activeTab === "unsubscribes" ? "unsubscribed" : undefined,
          query: effectiveQuery || undefined,
          page,
          perPage,
        });
        setSubscribers(response.data);
        setTotal(response.meta.total);
        setSelectedIds(new Set());
      } catch {
        toast.error("Failed to load subscribers");
      } finally {
        setIsLoading(false);
      }
    };

    fetchSubscribers();
  }, [
    activeTab,
    effectiveQuery,
    page,
    perPage,
    refreshKey,
    bulkRefresh,
    repository,
  ]);

  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const allSelected =
    subscribers.length > 0 &&
    subscribers.every((sub) => selectedIds.has(sub.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(subscribers.map((sub) => sub.id)));
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleBulkAction = async (
    action: "unsubscribe" | "resubscribe" | "delete",
  ) => {
    if (selectedIds.size === 0) {
      toast.error("Select at least one subscriber");
      return;
    }

    try {
      const result = await repository.bulk({
        action,
        subscriberIds: Array.from(selectedIds),
      });
      toast.success(`Bulk action completed (${result.action})`);
      setPage(1);
      setSelectedIds(new Set());
      setBulkRefresh((prev) => prev + 1);
    } catch {
      toast.error("Bulk action failed");
    }
  };

  return (
    <div className="space-y-4">
      {/* Table Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1 sm:w-[300px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search subscribers..."
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-xl border border-border bg-surface pl-9 pr-4 text-sm shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="w-full gap-2 rounded-xl sm:w-auto"
              >
                Bulk Actions
                <ChevronDown className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => handleBulkAction("unsubscribe")}>
                Unsubscribe
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleBulkAction("resubscribe")}>
                Resubscribe
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleBulkAction("delete")}>
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center justify-between gap-2 lg:justify-end">
          <span className="text-sm text-text-muted">
            Showing {subscribers.length} of {total} subscribers
          </span>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page <= 1}
            >
              <span className="sr-only">Previous</span>←
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={page >= totalPages}
            >
              <span className="sr-only">Next</span>→
            </Button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-[780px] w-full text-left text-sm">
            <thead className="bg-surface-muted/50 text-text-muted">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all subscribers on this page"
                    className="rounded border-border bg-surface"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="px-4 py-3 font-medium">Subscriber</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Open Rate</th>
                <th className="px-4 py-3 font-medium text-right">Click Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-text-muted"
                  >
                    Loading subscribers...
                  </td>
                </tr>
              ) : subscribers.length > 0 ? (
                subscribers.map((sub) => {
                  const avatarColor =
                    avatarColors[
                      Math.abs(hashCode(sub.id)) % avatarColors.length
                    ];
                  return (
                    <tr
                      key={sub.id}
                      className="group hover:bg-surface-muted/50"
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${sub.email}`}
                          className="rounded border-border bg-surface"
                          checked={selectedIds.has(sub.id)}
                          onChange={() => toggleSelect(sub.id)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`h-8 w-8 rounded-full ${avatarColor} flex items-center justify-center text-white text-xs font-bold`}
                          >
                            {sub.email[0].toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium text-text">
                              {sub.email}
                            </div>
                            <div className="text-xs text-text-muted">
                              {sub.name || "No name provided"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-text-muted">
                        {sub.created_at
                          ? format(new Date(sub.created_at), "MMM d, yyyy")
                          : "--"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                            sub.status === "active"
                              ? "bg-success-soft text-success"
                              : sub.status === "unsubscribed"
                                ? "bg-danger-soft text-danger"
                                : "bg-warning-soft text-warning"
                          }`}
                        >
                          {formatStatus(sub.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-text-muted">
                        {sub.open_rate === null || sub.open_rate === undefined
                          ? "--"
                          : formatPercent(sub.open_rate)}
                      </td>
                      <td className="px-4 py-3 text-right text-text-muted">
                        {sub.click_rate === null || sub.click_rate === undefined
                          ? "--"
                          : formatPercent(sub.click_rate)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-text-muted"
                  >
                    No subscribers found matching your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function formatStatus(status?: string | null) {
  if (!status) return "Unknown";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatPercent(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);
}

function hashCode(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
