"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import { ArrowLeft, ArrowRight, Pencil } from "lucide-react";
import PageHeader from "@/components/shell/PageHeader";
import DateRangePicker from "@/components/grow/DateRangePicker";
import { Button } from "@/components/ui/button";
import type { CreatorProfileReport } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

const formatDateParam = (date: Date) => format(date, "yyyy-MM-dd");

const formatNumber = (value?: number | null) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(
    value ?? 0,
  );

const formatPercent = (value?: number | null) => {
  if (value == null) return "—";
  return `${(value * 100).toFixed(2)}%`;
};

export default function CreatorProfileReportsPage() {
  const repository = useMemo(
    () => createBrowserAppServices().creatorProfile,
    [],
  );
  const defaultRange = useMemo<DateRange>(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - 29);
    return { from, to };
  }, []);

  const [dateRange, setDateRange] = useState<DateRange>(defaultRange);
  const [report, setReport] = useState<CreatorProfileReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!dateRange.from || !dateRange.to) {
      return;
    }
    let active = true;
    const load = async () => {
      setIsLoading(true);
      try {
        const data = await repository.getReport({
          start: formatDateParam(dateRange.from!),
          end: formatDateParam(dateRange.to!),
        });
        if (active) {
          setReport(data);
        }
      } catch {
        if (active) {
          toast.error("Failed to load profile reports");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [dateRange.from, dateRange.to, repository]);

  const totals = report?.totals;
  const conversionPercent = (report?.conversion_rate ?? 0) * 100;

  return (
    <div className="space-y-8 pb-12">
      <PageHeader
        title="Creator Profile reports"
        subtitle="Track how your profile is converting visitors into subscribers."
        actions={
          <>
            <Button asChild variant="outline" className="h-9">
              <Link href="/grow/profile">
                <Pencil className="size-4" aria-hidden="true" />
                Edit profile
              </Link>
            </Button>
            <DateRangePicker value={dateRange} onChange={setDateRange} />
          </>
        }
      />

      <div
        className="grid border-y border-border sm:grid-cols-3"
        aria-busy={isLoading}
        aria-live="polite"
      >
        {[
          {
            label: "Profile views",
            value: totals ? formatNumber(totals.views) : "—",
          },
          {
            label: "Subscribers",
            value: totals ? formatNumber(totals.subscribers) : "—",
          },
          {
            label: "Conversion rate",
            value: report ? formatPercent(report.conversion_rate) : "—",
          },
        ].map((metric, index) => (
          <div
            key={metric.label}
            className={`px-1 py-5 sm:px-6 ${
              index > 0
                ? "border-t border-border sm:border-l sm:border-t-0"
                : ""
            }`}
          >
            <div className="text-sm font-medium text-text-muted">
              {metric.label}
            </div>
            <div className="mt-2 font-[var(--font-display)] text-[32px] font-bold tracking-[-0.04em] text-text">
              {isLoading ? "Loading…" : metric.value}
            </div>
          </div>
        ))}
      </div>

      {!isLoading && totals && totals.views > 0 ? (
        <section className="grid overflow-hidden rounded-[10px] border border-border bg-surface lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.75fr)]">
          <div className="border-b border-border p-6 lg:border-b-0 lg:border-r lg:p-8">
            <p className="text-xs font-semibold text-text-muted">
              Profile conversion
            </p>
            <h2 className="mt-2 font-[var(--font-display)] text-2xl font-bold tracking-[-0.03em]">
              {formatNumber(totals.views)} visits produced{" "}
              {formatNumber(totals.subscribers)} subscribers
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-text-muted">
              This demo report uses browser-local activity for the selected date
              range. Resetting the demo restores the same baseline.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3 text-sm font-semibold">
              <span className="rounded-md border border-border bg-surface-muted px-3 py-2">
                {formatNumber(totals.views)} profile views
              </span>
              <ArrowRight
                className="size-4 text-text-muted"
                aria-hidden="true"
              />
              <span className="rounded-md border border-success-border bg-success-soft px-3 py-2 text-success">
                {formatNumber(totals.subscribers)} subscribers
              </span>
            </div>

            <div className="mt-7">
              <div className="mb-2 flex items-center justify-between text-xs font-medium text-text-muted">
                <span>Visit-to-subscriber conversion</span>
                <span>{formatPercent(report?.conversion_rate)}</span>
              </div>
              <progress
                className="h-2 w-full overflow-hidden rounded-full accent-primary"
                max={100}
                value={conversionPercent}
                aria-label="Visit-to-subscriber conversion rate"
              >
                {formatPercent(report?.conversion_rate)}
              </progress>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-8 bg-surface-muted/45 p-6 lg:p-8">
            <div>
              <p className="text-xs font-semibold text-text-muted">Next step</p>
              <h2 className="mt-2 text-lg font-bold">Keep the promise clear</h2>
              <p className="mt-2 text-sm leading-6 text-text-muted">
                A specific headline and signup promise help visitors understand
                why they should subscribe.
              </p>
            </div>
            <Button
              asChild
              variant="outline"
              className="justify-between bg-surface"
            >
              <Link href="/grow/profile">
                Review profile content
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      ) : null}

      {!isLoading && totals && totals.views === 0 ? (
        <div className="rounded-[10px] border border-dashed border-border bg-surface px-6 py-12 text-center">
          <div className="text-sm font-semibold">No profile activity yet</div>
          <p className="mx-auto mt-2 max-w-md text-sm text-text-muted">
            Try a wider date range, or open the editor to review what visitors
            will see.
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/grow/profile">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to profile
            </Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
