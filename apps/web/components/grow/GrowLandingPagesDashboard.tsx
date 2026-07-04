"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import { Menu, RefreshCw, Download } from "lucide-react";
import GrowChartCard from "@/components/grow/GrowChartCard";
import GrowContentControls from "@/components/grow/GrowContentControls";
import DateRangePicker from "@/components/grow/DateRangePicker";
import PageHeader from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { GrowContentReport, GrowContentItem } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

const buildDefaultRange = (): DateRange => {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - 30);
  return { from, to };
};

const formatNumber = (value?: number) =>
  new Intl.NumberFormat("en-US").format(value ?? 0);
const formatDateParam = (date: Date) => format(date, "yyyy-MM-dd");

export default function GrowLandingPagesDashboard() {
  const repository = useMemo(
    () => createBrowserAppServices().growthContent,
    [],
  );
  const [range, setRange] = useState<DateRange>(buildDefaultRange());
  const [report, setReport] = useState<GrowContentReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const resolvedRange = useMemo(() => {
    if (!range?.from || !range?.to) {
      return buildDefaultRange();
    }
    return range;
  }, [range]);

  const fetchReport = useCallback(async () => {
    if (!resolvedRange.from || !resolvedRange.to) {
      return;
    }
    setIsLoading(true);
    try {
      const data = await repository.getReport({
        start: formatDateParam(resolvedRange.from),
        end: formatDateParam(resolvedRange.to),
      });
      setReport(data);
    } catch {
      toast.error("Failed to load landing page insights");
    } finally {
      setIsLoading(false);
    }
  }, [repository, resolvedRange.from, resolvedRange.to]);

  const handleDelete = async (item: GrowContentItem) => {
    try {
      if (item.type === "form") {
        await repository.deleteForm(item.id);
      } else {
        await repository.deleteLandingPage(item.id);
      }
      setReport((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.filter((entry) => entry.id !== item.id),
            }
          : prev,
      );
      toast.success(
        `${item.type === "form" ? "Form" : "Landing page"} deleted`,
      );
      void fetchReport();
    } catch {
      toast.error("Failed to delete item");
    }
  };

  useEffect(() => {
    if (!resolvedRange.from || !resolvedRange.to) return;
    let active = true;
    void repository
      .getReport({
        start: formatDateParam(resolvedRange.from),
        end: formatDateParam(resolvedRange.to),
      })
      .then((data) => {
        if (active) setReport(data);
      })
      .catch(() => {
        if (active) toast.error("Failed to load landing page insights");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repository, resolvedRange.from, resolvedRange.to]);

  const handleExport = () => {
    if (!report?.items?.length) {
      toast.error("No landing page data to export");
      return;
    }
    const rows = [
      ["Name", "Type", "Status", "Visitors", "Subscribers", "Conversion rate"],
      ...report.items.map((item) => [
        item.name,
        item.type,
        item.status,
        String(item.visitors ?? 0),
        String(item.subscribers ?? 0),
        `${(item.conversion_rate ?? 0).toFixed(2)}%`,
      ]),
    ];
    const csv = rows
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "landing-pages-forms.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const totals = report?.totals;

  return (
    <GrowContentControls
      items={report?.items ?? []}
      isLoading={isLoading}
      onDelete={handleDelete}
    >
      <PageHeader
        title="Landing pages & forms"
        subtitle="Measure the signup experiences growing the Sunday Dispatch audience."
        actions={
          <>
            <DateRangePicker value={resolvedRange} onChange={setRange} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-9 w-9"
                  aria-label="Landing page and form actions"
                >
                  <Menu className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={fetchReport}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Refresh data
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={handleExport}>
                  <Download className="mr-2 h-4 w-4" />
                  Export CSV
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      <div className="mt-8 grid border-y border-border sm:grid-cols-4">
        {[
          ["Today", totals?.today],
          ["Past 7 days", totals?.last_7_days],
          ["Past 30 days", totals?.last_30_days],
          ["All time", totals?.total],
        ].map(([label, value], index) => (
          <div
            key={String(label)}
            className={`py-5 sm:px-5 ${
              index > 0
                ? "border-t border-border sm:border-l sm:border-t-0"
                : ""
            }`}
          >
            <p className="text-xs font-medium text-text-muted">{label}</p>
            <p className="mt-2 font-[var(--font-display)] text-3xl font-bold tracking-[-0.04em]">
              {formatNumber(value as number | undefined)}
            </p>
            <p className="mt-1 text-xs text-text-muted">Subscribers captured</p>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-[10px] border border-border bg-surface p-5">
        <div>
          <p className="text-xs font-semibold text-text-muted">
            Signup activity
          </p>
          <h2 className="mt-1 text-lg font-bold">Subscribers over time</h2>
        </div>
        <GrowChartCard
          range={resolvedRange}
          series={report?.series}
          isLoading={isLoading}
        />
      </div>
    </GrowContentControls>
  );
}
