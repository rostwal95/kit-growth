"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { Broadcast } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

type BroadcastsTableProps = {
  broadcasts: Broadcast[];
  filter?: string;
  searchQuery?: string;
  statusFilter?: string;
  audienceFilter?: string;
};

const statusForLabel = (label: string) => {
  const normalized = label.trim().toLowerCase();
  if (normalized === "drafts") return "draft";
  if (normalized === "published") return "sent";
  if (normalized === "processing") return "sending";
  return normalized;
};

export default function BroadcastsTable({
  broadcasts,
  filter = "All",
  searchQuery = "",
  statusFilter = "All",
  audienceFilter = "All subscribers",
}: BroadcastsTableProps) {
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const services = useMemo(() => createBrowserAppServices(), []);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredBroadcasts = useMemo(
    () =>
      broadcasts.filter((b) => {
        if (deletedIds.has(b.id)) return false;
        if (filter !== "All") {
          if (b.status !== statusForLabel(filter)) return false;
        }
        if (
          statusFilter &&
          statusFilter !== "All" &&
          b.status !== statusForLabel(statusFilter)
        ) {
          return false;
        }
        if (audienceFilter && audienceFilter !== "All subscribers") {
          const audienceType = b.audience?.type || "all_active";
          if (audienceFilter === "Segment" && audienceType !== "segment")
            return false;
          if (audienceFilter === "Tag" && audienceType !== "tag") return false;
        }
        if (normalizedSearch) {
          const subject = b.subject || b.name || "";
          if (!subject.toLowerCase().includes(normalizedSearch)) {
            return false;
          }
        }
        return true;
      }),
    [
      broadcasts,
      deletedIds,
      filter,
      normalizedSearch,
      statusFilter,
      audienceFilter,
    ],
  );

  const formatRate = (value?: number | null) => {
    if (value == null) {
      return "—";
    }
    return `${(value * 100).toFixed(1)}%`;
  };

  const handleDelete = async (broadcast: Broadcast) => {
    if (broadcast.status !== "draft") {
      return;
    }
    const confirmed = window.confirm(
      "Delete this draft? This cannot be undone.",
    );
    if (!confirmed) {
      return;
    }
    setDeletingId(broadcast.id);
    try {
      await services.broadcasts.delete(broadcast.id);
      setDeletedIds((current) => new Set(current).add(broadcast.id));
      toast.success(
        services.runtime === "demo"
          ? "Draft deleted from this demo"
          : "Draft deleted",
      );
    } catch {
      toast.error("Failed to delete draft");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="overflow-x-auto rounded-[10px] border border-border bg-surface">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-surface-muted text-left text-xs font-semibold text-text-muted">
          <tr>
            <th className="px-4 py-3">Subject</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Audience</th>
            <th className="px-4 py-3">Open rate</th>
            <th className="px-4 py-3 text-right">Sent</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {filteredBroadcasts.map((broadcast) => (
            <tr
              key={broadcast.id}
              className="group transition-colors hover:bg-surface-muted/50"
            >
              <td className="min-w-72 px-4 py-4 font-medium text-text">
                <Link
                  href={`/send/broadcasts/${broadcast.id}/${broadcast.status === "draft" ? "edit" : "publish"}`}
                  className="hover:underline"
                >
                  {broadcast.subject || broadcast.name || "Untitled Broadcast"}
                </Link>
              </td>
              <td className="px-4 py-4">
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                    broadcast.status === "sent"
                      ? "border border-success-border bg-success-soft text-success"
                      : broadcast.status === "scheduled"
                        ? "border border-brand/30 bg-brand-soft text-brand-dark"
                        : "border border-border bg-surface-muted text-text-muted"
                  }`}
                >
                  {broadcast.status === "sent"
                    ? "Published"
                    : broadcast.status === "sending"
                      ? "Processing"
                      : broadcast.status.charAt(0).toUpperCase() +
                        broadcast.status.slice(1)}
                </span>
              </td>
              <td className="px-4 py-4 text-text-muted">
                {broadcast.audience?.label ||
                  (broadcast.status === "draft" ? "Choose at review" : "—")}
              </td>
              <td className="px-4 py-4 text-text-muted">
                {formatRate(broadcast.metrics?.open_rate ?? null)}
              </td>
              <td className="px-4 py-4 text-right text-text-muted">
                {broadcast.sent_at
                  ? format(new Date(broadcast.sent_at), "MMM d")
                  : broadcast.scheduled_for
                    ? format(new Date(broadcast.scheduled_for), "MMM d")
                    : "Draft"}
              </td>
              <td className="px-4 py-4 text-right">
                {broadcast.status === "draft" ? (
                  <button
                    type="button"
                    onClick={() => handleDelete(broadcast)}
                    disabled={deletingId === broadcast.id}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-muted opacity-0 transition hover:bg-surface-muted hover:text-text group-hover:opacity-100 focus:opacity-100 disabled:opacity-50"
                    aria-label="Delete draft"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : (
                  <span className="text-text-muted">—</span>
                )}
              </td>
            </tr>
          ))}
          {filteredBroadcasts.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-text-muted">
                No broadcasts found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
