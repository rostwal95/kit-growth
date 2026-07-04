"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import type { ContentReport } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

type ReportsDrawerProps = {
  title?: string;
  trigger?: ReactNode;
  contentType?: "form" | "landing_page";
  contentId?: string | null;
};

const formatNumber = (value?: number | null) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(
    value ?? 0,
  );

const formatPercent = (value?: number | null) =>
  value == null ? "—" : `${value.toFixed(2)}%`;

const renderBreakdown = (
  title: string,
  rows: Array<{ label: string; value: number }> | undefined,
) => (
  <div className="rounded-2xl border border-border bg-surface p-5">
    <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
      {title}
    </div>
    <div className="mt-4 space-y-3 text-sm">
      {rows?.length ? (
        rows.map((row) => (
          <div
            key={`${title}-${row.label}`}
            className="flex items-center justify-between"
          >
            <div className="text-text-muted">{row.label}</div>
            <div className="font-medium text-text">
              {formatNumber(row.value)}
            </div>
          </div>
        ))
      ) : (
        <div className="text-xs text-text-muted">No attribution data yet.</div>
      )}
    </div>
  </div>
);

export default function ReportsDrawer({
  title = "Landing page performance",
  trigger,
  contentType,
  contentId,
}: ReportsDrawerProps) {
  const services = useMemo(() => createBrowserAppServices(), []);
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState<ContentReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!open || !contentType || !contentId) {
      return;
    }
    let isMounted = true;
    const loadReport = async () => {
      setIsLoading(true);
      try {
        const data = await services.growthContent.getContentReport(
          contentType,
          contentId,
        );
        if (!isMounted) return;
        setReport(data);
      } catch {
        if (isMounted) {
          toast.error("Failed to load reports");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };
    loadReport();
    return () => {
      isMounted = false;
    };
  }, [open, contentType, contentId, services.growthContent]);

  const handleExport = async () => {
    if (!contentType || !contentId || !report?.range) {
      return;
    }
    setIsExporting(true);
    try {
      const blob = await services.subscribers.exportCsv({
        sourceType: contentType,
        sourceId: contentId,
        createdFrom: report.range.start,
        createdTo: report.range.end,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const startLabel = format(new Date(report.range.start), "yyyyMMdd");
      const endLabel = format(new Date(report.range.end), "yyyyMMdd");
      link.download = `${contentType}-subscribers-${startLabel}-${endLabel}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("Export ready");
    } catch {
      toast.error("Failed to export subscribers");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="relative">
      <div onClick={() => setOpen(true)}>
        {trigger || (
          <Button variant="outline" size="sm">
            Reports
          </Button>
        )}
      </div>
      {open ? (
        <>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-black/30"
            aria-label="Close reports"
          />
          <div className="fixed right-0 top-0 z-50 h-full w-full max-w-xl border-l border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
                  Reports
                </div>
                <div className="mt-2 text-lg font-semibold text-text">
                  {title}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {contentId ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExport}
                    disabled={isExporting}
                  >
                    {isExporting ? "Exporting..." : "Export CSV"}
                  </Button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full border border-border px-3 py-1 text-xs text-text-muted hover:text-text"
                >
                  Close
                </button>
              </div>
            </div>

            {!contentId ? (
              <div className="mt-6 rounded-2xl border border-dashed border-border bg-surface-muted p-4 text-sm text-text-muted">
                Save and publish to unlock performance reports.
              </div>
            ) : (
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {[
                  {
                    label: "Visitors",
                    value: formatNumber(report?.totals.visitors),
                  },
                  {
                    label: "Subscribers",
                    value: formatNumber(report?.totals.subscribers),
                  },
                  {
                    label: "Conversion",
                    value: formatPercent(report?.totals.conversion_rate),
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl border border-border bg-surface-muted p-4"
                  >
                    <div className="text-xs text-text-muted">{kpi.label}</div>
                    <div className="mt-2 text-lg font-semibold text-text">
                      {isLoading ? "—" : kpi.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 rounded-2xl border border-border bg-surface-muted p-5">
              <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
                Conversion trend
              </div>
              <div className="mt-4 h-40 rounded-2xl border border-dashed border-border bg-surface" />
            </div>

            <div className="mt-6 rounded-2xl border border-border bg-surface p-5">
              <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
                Top referrers
              </div>
              <div className="mt-4 space-y-3 text-sm">
                {report?.referrers?.length ? (
                  report.referrers.map((referrer) => (
                    <div
                      key={referrer.label}
                      className="flex items-center justify-between"
                    >
                      <div className="text-text-muted">{referrer.label}</div>
                      <div className="font-medium text-text">
                        {formatNumber(referrer.value)}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-text-muted">
                    No referrers recorded yet.
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {renderBreakdown("Top UTM sources", report?.utm?.source)}
              {renderBreakdown("Top UTM campaigns", report?.utm?.campaign)}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
