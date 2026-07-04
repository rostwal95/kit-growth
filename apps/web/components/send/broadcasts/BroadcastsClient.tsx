"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import BroadcastKpiRow from "@/components/send/broadcasts/BroadcastKpiRow";
import BroadcastPerformanceCard from "@/components/send/broadcasts/BroadcastPerformanceCard";
import BroadcastFiltersBar, {
  type BroadcastFilters,
} from "@/components/send/broadcasts/BroadcastFiltersBar";
import BroadcastsTable from "@/components/send/broadcasts/BroadcastsTable";
import type {
  Broadcast,
  BroadcastAnalyticsSummary,
  BroadcastPerformance,
} from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

type BroadcastsClientProps = {
  broadcasts: Broadcast[];
  activeTab: string;
  summary: BroadcastAnalyticsSummary | null;
  performance: BroadcastPerformance | null;
};

const normalizeStatus = (status: string) => status.trim().toLowerCase();
const normalizeAudience = (value: string) => value.trim().toLowerCase();

const apiStatusFor = (label: string) => {
  const normalized = normalizeStatus(label);
  if (normalized === "published") return "sent";
  if (normalized === "processing") return "sending";
  return normalized;
};

const filterBroadcasts = (
  broadcasts: Broadcast[],
  activeTab: string,
  filters: BroadcastFilters,
) => {
  const statusFilter = normalizeStatus(filters.status);
  const audienceFilter = normalizeAudience(filters.audience);
  const search = filters.query.trim().toLowerCase();
  return broadcasts.filter((broadcast) => {
    if (activeTab !== "All") {
      if (broadcast.status !== apiStatusFor(activeTab)) return false;
    }
    if (
      filters.status !== "All" &&
      broadcast.status !== apiStatusFor(statusFilter)
    )
      return false;
    if (audienceFilter !== "all subscribers") {
      const audienceType = broadcast.audience?.type || "all_active";
      if (audienceFilter === "segment" && audienceType !== "segment")
        return false;
      if (audienceFilter === "tag" && audienceType !== "tag") return false;
    }
    if (search) {
      const subject = broadcast.subject || broadcast.name || "";
      if (!subject.toLowerCase().includes(search)) return false;
    }
    return true;
  });
};

const buildCsv = (rows: string[][]) =>
  rows
    .map((row) =>
      row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
    )
    .join("\n");

export default function BroadcastsClient({
  broadcasts,
  activeTab,
  summary,
  performance,
}: BroadcastsClientProps) {
  const services = useMemo(() => createBrowserAppServices(), []);
  const [items, setItems] = useState(broadcasts);
  const [filters, setFilters] = useState<BroadcastFilters>({
    query: "",
    status: "All",
    audience: "All subscribers",
  });

  useEffect(() => {
    if (services.runtime !== "demo") return;
    let active = true;
    void services.broadcasts.list().then((result) => {
      if (active) setItems(result);
    });
    return () => {
      active = false;
    };
  }, [services]);

  const filtered = useMemo(
    () => filterBroadcasts(items, activeTab, filters),
    [items, activeTab, filters],
  );

  const handleExport = () => {
    if (filtered.length === 0) {
      toast.error("No broadcasts to export");
      return;
    }
    const rows = [
      ["Subject", "Status", "Sent at", "Scheduled for", "Created at"],
      ...filtered.map((broadcast) => [
        broadcast.subject || broadcast.name || "Untitled broadcast",
        broadcast.status,
        broadcast.sent_at || "",
        broadcast.scheduled_for || "",
        broadcast.created_at || "",
      ]),
    ];
    const blob = new Blob([buildCsv(rows)], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "broadcasts.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <BroadcastKpiRow summary={summary} />
      <BroadcastPerformanceCard performance={performance} />
      <BroadcastFiltersBar
        filters={filters}
        onChange={setFilters}
        onExport={handleExport}
      />
      <BroadcastsTable
        broadcasts={items}
        filter={activeTab}
        searchQuery={filters.query}
        statusFilter={filters.status}
        audienceFilter={filters.audience}
      />
    </>
  );
}
