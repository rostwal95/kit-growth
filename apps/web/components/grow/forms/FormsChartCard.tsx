"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { GrowContentSeriesPoint } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

const ranges = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
];

type FormsChartCardProps = {
  initialSeries?: GrowContentSeriesPoint[];
  initialRangeDays?: number;
};

type ChartPoint = {
  date: Date;
  value: number;
};

const toChartSeries = (series: GrowContentSeriesPoint[]) =>
  series
    .map((point) => {
      const parsed = new Date(point.day);
      if (Number.isNaN(parsed.getTime())) {
        return null;
      }
      return { date: parsed, value: point.subscribers } satisfies ChartPoint;
    })
    .filter((point): point is ChartPoint => Boolean(point));

export default function FormsChartCard({
  initialSeries = [],
  initialRangeDays = 30,
}: FormsChartCardProps) {
  const repository = useMemo(
    () => createBrowserAppServices().growthContent,
    [],
  );
  const [activeDays, setActiveDays] = useState(initialRangeDays);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const initialChartSeries = useMemo(
    () => toChartSeries(initialSeries),
    [initialSeries],
  );
  const [loadedRange, setLoadedRange] = useState<{
    days: number;
    series: ChartPoint[];
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const series =
    loadedRange?.days === activeDays ? loadedRange.series : initialChartSeries;

  const handleRangeChange = async (days: number) => {
    setActiveDays(days);
    setIsLoading(true);
    try {
      const report = await repository.getReport({ type: "form", range: days });
      setLoadedRange({ days, series: toChartSeries(report.series) });
    } catch {
    } finally {
      setIsLoading(false);
    }
  };

  const maxValue = Math.max(...series.map((item) => item.value), 10);
  const yStep = Math.max(10, Math.ceil(maxValue / 6 / 10) * 10);
  const yMax = yStep * 6;

  const labelStep = Math.max(1, Math.floor(series.length / 7));
  const labelIndices = new Set<number>();
  for (let i = 0; i < series.length; i += labelStep) {
    labelIndices.add(i);
  }
  labelIndices.add(series.length - 1);

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm text-text-muted">Form activity</div>
          <div className="mt-1 text-lg font-semibold">
            Submissions over time
          </div>
        </div>
        <div className="flex items-center gap-2">
          {ranges.map((range) => (
            <Button
              key={range.label}
              variant={activeDays === range.days ? "default" : "outline"}
              size="sm"
              type="button"
              onClick={() => handleRangeChange(range.days)}
            >
              {range.label}
            </Button>
          ))}
        </div>
      </div>
      <div className="w-full pt-6">
        <div className="relative h-64 w-full">
          {isLoading ? (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-text-muted">
              Loading activity...
            </div>
          ) : null}
          <div className="absolute left-0 top-0 bottom-8 flex flex-col justify-between text-xs text-text-muted">
            {Array.from({ length: 7 }, (_, index) => (
              <span key={index}>{yMax - yStep * index}</span>
            ))}
          </div>

          <div className="absolute left-8 right-0 top-0 bottom-8 flex flex-col justify-between">
            {Array.from({ length: 7 }, (_, index) => (
              <div key={index} className="h-px w-full bg-border/50" />
            ))}
          </div>

          <div className="absolute left-8 right-0 top-0 bottom-8 flex items-end justify-between gap-1 pt-2">
            {series.map((item, index) => (
              <div
                key={item.date.toISOString()}
                className="group relative flex h-full w-full flex-col justify-end"
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() =>
                  setHoveredIndex((prev) => (prev === index ? null : prev))
                }
              >
                <div
                  className="w-full rounded-t-sm bg-[#93c5fd] transition-all hover:opacity-80"
                  style={{ height: `${(item.value / yMax) * 100}%` }}
                >
                  <div className="h-1 w-full bg-[#3b82f6] opacity-60" />
                </div>
                {hoveredIndex === index ? (
                  <div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded bg-black px-2 py-1 text-xs text-white shadow-lg">
                    <div className="font-medium">
                      {format(item.date, "MMM d")}
                    </div>
                    <div>{item.value} submissions</div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          <div className="absolute bottom-0 left-8 right-0 flex justify-between text-xs text-text-muted">
            {series.map((item, index) =>
              labelIndices.has(index) ? (
                <span key={item.date.toISOString()}>
                  {format(item.date, "MMM d")}
                </span>
              ) : (
                <span key={item.date.toISOString()} />
              ),
            )}
          </div>
        </div>
        <div className="mt-6 h-px bg-border ml-8" />
      </div>
    </Card>
  );
}
