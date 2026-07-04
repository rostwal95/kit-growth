"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import Tooltip from "@/components/ui/tooltip";

type SubscriberScoringChartProps = {
  scores: Record<string, number>;
};

type ScorePoint = {
  x: number;
  y: number;
  value: number;
  score: number;
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);

const plotX = (index: number, count: number) =>
  count === 1 ? 50 : 4 + (index / (count - 1)) * 92;
const plotY = (value: number, max: number) =>
  max > 0 ? 95 - (value / max) * 90 : 95;

const buildPath = (values: number[]) => {
  if (values.length === 0) return "";
  const max = Math.max(...values, 1);
  let path = "";
  let started = false;

  values.forEach((value, index) => {
    if (value <= 0) {
      // Break the line when there is no data for this score
      started = false;
      return;
    }

    const x = plotX(index, values.length);
    const y = plotY(value, max);

    if (!started) {
      path += `M ${x} ${y}`;
      started = true;
    } else {
      path += ` L ${x} ${y}`;
    }
  });

  return path;
};

export default function SubscriberScoringChart({
  scores,
}: SubscriberScoringChartProps) {
  const values = [
    scores["1"] || 0,
    scores["2"] || 0,
    scores["3"] || 0,
    scores["4"] || 0,
    scores["5"] || 0,
  ];
  const max = Math.max(...values, 0);
  const ticks =
    max > 0
      ? Array.from({ length: 5 }, (_, index) =>
          Math.round(((4 - index) / 4) * max),
        )
      : [0, 0, 0, 0, 0];
  const path = buildPath(values);
  const points: ScorePoint[] = values.map((value, index) => {
    const x = plotX(index, values.length);
    const y = plotY(value, max);
    return { x, y, value, score: index + 1 };
  });
  const [hoveredPoint, setHoveredPoint] = useState<ScorePoint | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [tooltipStyle, setTooltipStyle] = useState<{
    left: number;
    top: number;
  } | null>(null);

  useLayoutEffect(() => {
    if (!hoveredPoint) return;
    const container = containerRef.current;
    const tooltip = tooltipRef.current;
    if (!container || !tooltip) return;

    const containerRect = container.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    const offset = 8;
    const x = (hoveredPoint.x / 100) * containerRect.width;
    const y = (hoveredPoint.y / 100) * containerRect.height;

    let left = x - tooltipRect.width / 2;
    let top = y - tooltipRect.height - offset;

    if (top < 0) {
      top = y + offset;
    }
    if (top + tooltipRect.height > containerRect.height) {
      top = Math.max(0, containerRect.height - tooltipRect.height);
    }

    left = Math.max(0, Math.min(left, containerRect.width - tooltipRect.width));
    setTooltipStyle({ left, top });
  }, [hoveredPoint]);

  return (
    <Card className="p-6 overflow-hidden">
      <div className="mb-6 flex items-center gap-2">
        <h3 className="font-semibold text-text">
          Engagement: subscriber scoring
        </h3>
        <Tooltip content="Subscribers grouped by engagement score (1 to 5).">
          <HelpCircle className="h-4 w-4 text-text-muted" aria-hidden="true" />
        </Tooltip>
      </div>

      {max === 0 && (
        <div className="rounded-lg border border-dashed border-border bg-surface-muted p-6 text-sm text-text-muted">
          No engagement data yet.
        </div>
      )}
      {max > 0 && (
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

          <div className="absolute bottom-8 left-12 right-0 top-0">
            <div
              className="relative h-full w-full overflow-hidden"
              ref={containerRef}
            >
              <svg
                className="h-full w-full"
                preserveAspectRatio="none"
                viewBox="0 0 100 100"
              >
                <defs>
                  <linearGradient
                    id="subscriber-score-gradient"
                    x1="0"
                    x2="1"
                    y1="0"
                    y2="0"
                  >
                    <stop offset="0%" stopColor="#ef4444" />
                    <stop offset="50%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#22c55e" />
                  </linearGradient>
                </defs>
                <path
                  d={path}
                  fill="none"
                  stroke="url(#subscriber-score-gradient)"
                  strokeWidth="3"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {points.map((point) => {
                if (point.value <= 0) return null;
                const isActive = hoveredPoint?.score === point.score;
                return (
                  <button
                    key={point.score}
                    type="button"
                    aria-label={`Score ${point.score}: ${formatNumber(point.value)} subscribers`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900 shadow-sm transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
                      isActive ? "h-4 w-4 scale-110" : "h-3 w-3"
                    }`}
                    style={{ left: `${point.x}%`, top: `${point.y}%` }}
                    onMouseEnter={() => setHoveredPoint(point)}
                    onMouseLeave={() => setHoveredPoint(null)}
                    onFocus={() => setHoveredPoint(point)}
                    onBlur={() => setHoveredPoint(null)}
                  />
                );
              })}
              {hoveredPoint && (
                <div
                  ref={tooltipRef}
                  className={`pointer-events-none absolute z-20 ${
                    tooltipStyle ? "opacity-100" : "opacity-0"
                  }`}
                  style={tooltipStyle ?? { left: 0, top: 0 }}
                >
                  <div className="rounded-md border border-border bg-surface px-2 py-1 text-xs text-text shadow-sm">
                    {`Score ${hoveredPoint.score}: ${formatNumber(hoveredPoint.value)} subscribers`}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="absolute bottom-0 left-12 right-0 flex justify-between text-xs text-text-muted px-4">
            <span>1 Star</span>
            <span>2 Stars</span>
            <span>3 Stars</span>
            <span>4 Stars</span>
            <span>5 Stars</span>
          </div>
        </div>
      )}
    </Card>
  );
}
