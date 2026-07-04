"use client";

import { HelpCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import Tooltip from "@/components/ui/tooltip";
import { DashboardBroadcast } from "@/lib/api";

type RecentBroadcastChartProps = {
  broadcasts: DashboardBroadcast[];
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);

const formatPercent = (value?: number | null) => {
  if (value == null) return "--";
  return `${(value * 100).toFixed(2)}%`;
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "Not sent yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date);
};

const buildPath = (values: number[]) => {
  if (values.length === 0) return "";
  const max = Math.max(...values, 0.01);
  return values
    .map((value, index) => {
      const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
      const y = 100 - (value / max) * 100;
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
};

export default function RecentBroadcastChart({ broadcasts }: RecentBroadcastChartProps) {
  const chartData = [...broadcasts].reverse();
  const recipientsMax = Math.max(...chartData.map((item) => item.recipients), 0);
  const openRates = chartData.map((item) => item.open_rate || 0);
  const clickRates = chartData.map((item) => item.click_rate || 0);
  const openPath = buildPath(openRates);
  const clickPath = buildPath(clickRates);
  const ticks = recipientsMax > 0
    ? Array.from({ length: 5 }, (_, index) =>
        Math.round(((4 - index) / 4) * recipientsMax)
      )
    : [0, 0, 0, 0, 0];

  return (
    <Card className="p-6">
      <div className="mb-6 flex items-center gap-2">
        <h3 className="font-semibold text-text">Recent broadcast performance</h3>
        <Tooltip content="Open and click rates for your latest broadcasts.">
          <HelpCircle className="h-4 w-4 text-text-muted" aria-hidden="true" />
        </Tooltip>
      </div>

      {chartData.length === 0 && (
        <div className="rounded-lg border border-dashed border-border bg-surface-muted p-6 text-sm text-text-muted">
          No broadcast activity yet.
        </div>
      )}
      {chartData.length > 0 && (
        <div className="relative h-64 w-full">
          <div className="absolute left-0 top-0 bottom-8 flex flex-col justify-between text-xs text-text-muted">
            {ticks.map((tick, index) => (
              <span key={index}>{formatNumber(tick)}</span>
            ))}
          </div>

          <div className="absolute left-12 right-0 top-0 bottom-8 flex flex-col justify-between">
            {ticks.map((_, index) => (
              <div key={index} className="h-px w-full bg-border/50" />
            ))}
          </div>

          <div className="absolute left-12 right-0 top-0 bottom-8">
            <div className="flex h-full items-end justify-around px-4">
              {chartData.map((item, i) => {
                const height = recipientsMax > 0 ? (item.recipients / recipientsMax) * 100 : 0;
                const tooltipAlign = i >= chartData.length - 1 ? "right-full mr-2" : "left-full ml-2";
                const statusLabel = item.status === "scheduled" ? "Scheduled" : item.status === "sending" ? "Sending" : "Sent";
                return (
                  <div key={item.id} className="group relative flex h-full w-12 flex-col justify-end">
                    <div
                      className="w-full rounded-t-sm bg-[#bfdbfe] transition-all hover:bg-[#93c5fd]"
                      style={{ height: `${height}%` }}
                    />
                    <div
                      className={`absolute bottom-1/2 ${tooltipAlign} z-10 w-64 rounded-lg border border-border bg-surface p-3 shadow-xl opacity-0 transition-opacity group-hover:opacity-100`}
                    >
                      <div className="mb-1 text-sm font-medium">{item.subject || "Untitled broadcast"}</div>
                      <div className="mb-2 text-xs text-text-muted">
                        {statusLabel} {formatDateTime(item.sent_at || item.created_at)}
                      </div>
                      <div className="space-y-1 text-xs">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-2 rounded-full bg-surface-muted" />
                          <span>{formatNumber(item.recipients)} recipients</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-2 rounded-full bg-success" />
                          <span>{formatPercent(item.open_rate)} open rate</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-2 rounded-full bg-warning" />
                          <span>{formatPercent(item.click_rate)} click rate</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-2 rounded-full bg-brand-dark" />
                          <span>{formatPercent(item.click_to_open_rate)} click-to-open rate</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <svg className="absolute inset-0 h-full w-full pointer-events-none" preserveAspectRatio="none" viewBox="0 0 100 100">
              <path
                d={openPath}
                fill="none"
                className="text-success"
                stroke="currentColor"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={clickPath}
                fill="none"
                className="text-warning"
                stroke="currentColor"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
        </div>
      )}
      
      {/* Legend */}
      <div className="mt-4 flex items-center justify-center gap-6 text-xs text-text-muted">
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 bg-surface-muted" />
          <span>Recipients</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full border-2 border-success" />
          <span>Open rate</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full border-2 border-warning" />
          <span>Click rate</span>
        </div>
      </div>
    </Card>
  );
}
