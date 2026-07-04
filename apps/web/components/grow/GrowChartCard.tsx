"use client";

import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { addDays, differenceInCalendarDays, format } from "date-fns";
import type { GrowContentSeriesPoint } from "@/lib/api";

type GrowChartCardProps = {
  range?: DateRange;
  series?: GrowContentSeriesPoint[];
  isLoading?: boolean;
};

const buildSeries = (start: Date, end: Date) => {
  const days = Math.max(1, differenceInCalendarDays(end, start) + 1);
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(start, index);
    const base = 22 + (Math.sin(index / 2.4) + 1) * 28;
    const bump = (index % 7) * 3;
    const value = Math.round(Math.min(120, base + bump));
    return { date, value };
  });
};

export default function GrowChartCard({
  range,
  series,
  isLoading = false,
}: GrowChartCardProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const safeRange = useMemo(() => {
    if (range?.from && range?.to) {
      return { from: range.from, to: range.to };
    }
    const fallbackTo = new Date();
    const fallbackFrom = addDays(fallbackTo, -30);
    return { from: fallbackFrom, to: fallbackTo };
  }, [range]);

  const computedSeries = useMemo(() => {
    if (series && series.length > 0) {
      return series.map((point) => ({
        date: new Date(point.day),
        value: point.subscribers,
      }));
    }
    return buildSeries(safeRange.from!, safeRange.to!);
  }, [series, safeRange.from, safeRange.to]);

  const maxValue = Math.max(...computedSeries.map((item) => item.value), 10);
  const yStep = Math.max(10, Math.ceil(maxValue / 6 / 10) * 10);
  const yMax = yStep * 6;

  const labelStep = Math.max(1, Math.floor(computedSeries.length / 8));
  const labelIndices = new Set<number>();
  for (let i = 0; i < computedSeries.length; i += labelStep) {
    labelIndices.add(i);
  }
  labelIndices.add(computedSeries.length - 1);

  return (
    <div className="w-full pt-6">
      <div className="relative h-64 w-full">
        <div className="absolute left-0 top-0 bottom-8 flex flex-col justify-between text-xs text-text-muted">
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index}>{yMax - yStep * index}</span>
          ))}
        </div>

        <div className="absolute left-8 right-0 top-0 bottom-8 flex flex-col justify-between">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="h-px w-full bg-border/50" />
          ))}
        </div>

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-text-muted">
            Loading activity...
          </div>
        )}

        {!isLoading && (
          <div className="absolute left-8 right-0 top-0 bottom-8 flex items-end justify-between gap-1 pt-2">
            {computedSeries.map((item, index) => (
              <div
                key={item.date.toISOString()}
                className="group relative flex h-full w-full flex-col justify-end"
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() =>
                  setHoveredIndex((prev) => (prev === index ? null : prev))
                }
              >
                <div
                  className="w-full rounded-t-sm bg-[#60a5fa] transition-all hover:opacity-80"
                  style={{ height: `${(item.value / yMax) * 100}%` }}
                >
                  <div className="h-1 w-full bg-[#3b82f6] opacity-50"></div>
                </div>
                {hoveredIndex === index ? (
                  <div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded bg-black px-2 py-1 text-xs text-white shadow-lg">
                    <div className="font-medium">
                      {format(item.date, "MMM d")}
                    </div>
                    <div>{item.value} subscribers</div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}

        <div className="absolute bottom-0 left-8 right-0 flex justify-between text-xs text-text-muted">
          {computedSeries.map((item, index) =>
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
  );
}
