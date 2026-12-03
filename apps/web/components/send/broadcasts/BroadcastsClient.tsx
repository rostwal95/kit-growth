"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import BroadcastKpiRow from "@/components/send/broadcasts/BroadcastKpiRow";
import BroadcastPerformanceCard from "@/components/send/broadcasts/BroadcastPerformanceCard";
import BroadcastFiltersBar, {
  type BroadcastFilters,
} from "@/components/send/broadcasts/BroadcastFiltersBar";
import BroadcastsTable from "@/components/send/broadcasts/BroadcastsTable";
import EmptyState from "@/components/states/EmptyState";
import { Button } from "@/components/ui/button";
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
  if (normalized === "drafts") return "draft";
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
  summary: initialSummary,
  performance: initialPerformance,
}: BroadcastsClientProps) {
  const services = useMemo(() => createBrowserAppServices(), []);
  const [items, setItems] = useState(broadcasts);
  const [summary, setSummary] = useState(initialSummary);
  const [performance, setPerformance] = useState(initialPerformance);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    broadcasts.length ? "ready" : "loading",
  );
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState<BroadcastFilters>({
    query: "",
    status: "All",
    audience: "All subscribers",
  });

  useEffect(() => {
    let active = true;
    const repository = services.broadcasts;
    void repository.list().then(
      (result) => {
        if (!active) return;
        setItems(result);
        setStatus("ready");
      },
      () => {
        if (active) setStatus("error");
      },
    );
    if (services.runtime === "api") {
      void repository.getSummary().then(
        (result) => {
          if (active) setSummary(result);
        },
        () => undefined,
      );
    }
    void repository.getLatestPerformance().then(
      (result) => {
        if (active) setPerformance(result);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [attempt, services]);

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

  if (status === "loading") return <p role="status">Loading broadcasts…</p>;
  if (status === "error") {
    return (
      <div className="space-y-3" role="status">
        <p>Could not load broadcasts for this workspace.</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setStatus("loading");
            setAttempt((value) => value + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  if (!items.length) {
    return (
      <EmptyState
        title="No broadcasts yet"
        body="Create a draft for your next send."
        primaryLabel="New broadcast"
        primaryHref="/send/broadcasts/new"
      />
    );
  }

  return (
    <>
      {services.runtime === "demo" && (
        <p className="text-sm text-text-muted">Sample broadcast analytics</p>
      )}
      <BroadcastKpiRow summary={summary} />
      <BroadcastPerformanceCard performance={performance} simulated={services.runtime === "demo"} />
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
