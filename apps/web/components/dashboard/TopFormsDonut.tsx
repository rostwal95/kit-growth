"use client";

import { useMemo, useState } from "react";

type TopFormsDonutItem = {
  id?: string;
  label: string;
  count: number;
  growthPct?: number | null;
};

type TopFormsDonutProps = {
  items: TopFormsDonutItem[];
  rangeLabel?: string;
};

const colors = [
  "var(--color-blue-500)",
  "var(--color-blue-400)",
  "var(--color-blue-300)",
  "var(--color-blue-200)",
  "var(--color-blue-100)",
];

const CHART_SIZE = 160;
const CENTER = CHART_SIZE / 2;
const OUTER_RADIUS = 72;
const INNER_RADIUS = 46;
const TAU = Math.PI * 2;

const polarToCartesian = (radius: number, angle: number) => ({
  x: CENTER + radius * Math.cos(angle),
  y: CENTER + radius * Math.sin(angle),
});

const describeArc = (innerRadius: number, outerRadius: number, startAngle: number, endAngle: number) => {
  const fullCircle = endAngle - startAngle >= TAU;
  const safeEnd = fullCircle ? startAngle + TAU - 0.0001 : endAngle;
  const start = startAngle - Math.PI / 2;
  const end = safeEnd - Math.PI / 2;
  const largeArcFlag = end - start > Math.PI ? 1 : 0;

  const startOuter = polarToCartesian(outerRadius, start);
  const endOuter = polarToCartesian(outerRadius, end);
  const startInner = polarToCartesian(innerRadius, start);
  const endInner = polarToCartesian(innerRadius, end);

  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${endOuter.x} ${endOuter.y}`,
    `L ${endInner.x} ${endInner.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${startInner.x} ${startInner.y}`,
    "Z",
  ].join(" ");
};

export default function TopFormsDonut({ items, rangeLabel = "Last 7 days" }: TopFormsDonutProps) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const segments = useMemo(() => {
    if (total <= 0) return [];
    let currentAngle = 0;
    return items.map((item, index) => {
      const ratio = item.count / total;
      const startAngle = currentAngle;
      const endAngle = currentAngle + ratio * TAU;
      currentAngle = endAngle;
      return {
        ...item,
        index,
        color: colors[index % colors.length],
        startAngle,
        endAngle,
        midAngle: startAngle + (endAngle - startAngle) / 2,
      };
    });
  }, [items, total]);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const hoveredSegment = hoveredIndex == null ? null : segments[hoveredIndex];
  const tooltipPosition = hoveredSegment
    ? {
        x: CENTER + Math.cos(hoveredSegment.midAngle - Math.PI / 2) * (OUTER_RADIUS + 12),
        y: CENTER + Math.sin(hoveredSegment.midAngle - Math.PI / 2) * (OUTER_RADIUS + 12),
      }
    : null;
  const tooltipAlign = tooltipPosition
    ? tooltipPosition.x < CENTER * 0.6
      ? "left"
      : tooltipPosition.x > CENTER * 1.4
        ? "right"
        : "center"
    : "center";
  const tooltipPlacement = tooltipPosition && tooltipPosition.y < CENTER * 0.6 ? "bottom" : "top";

  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-semibold text-text">
          Top forms and landing pages{" "}
          <span className="ml-2 text-sm font-normal text-text-muted">{rangeLabel}</span>
        </h3>
      </div>
      <div>
        <div className="flex flex-col gap-8 sm:flex-row sm:items-center">
          <div className="relative flex h-40 w-40 flex-shrink-0 items-center justify-center">
            {total <= 0 && (
              <>
                <div className="absolute inset-0 rounded-full bg-surface-muted" />
                <div className="absolute inset-4 rounded-full bg-surface" />
              </>
            )}
            {total > 0 && (
              <>
                <svg
                  className="absolute inset-0 h-full w-full"
                  viewBox={`0 0 ${CHART_SIZE} ${CHART_SIZE}`}
                >
                  {segments.map((segment) => {
                    const isActive = hoveredIndex === segment.index;
                    const outer = isActive ? OUTER_RADIUS + 4 : OUTER_RADIUS;
                    const inner = isActive ? INNER_RADIUS - 2 : INNER_RADIUS;
                    const opacity = hoveredIndex == null || isActive ? 1 : 0.4;
                    return (
                      <path
                        key={segment.label}
                        d={describeArc(inner, outer, segment.startAngle, segment.endAngle)}
                        fill={segment.color}
                        opacity={opacity}
                        className="cursor-pointer transition-[opacity] duration-150"
                        role="button"
                        tabIndex={0}
                        aria-label={`${segment.label}: ${segment.count}`}
                        onMouseEnter={() => setHoveredIndex(segment.index)}
                        onMouseLeave={() => setHoveredIndex(null)}
                        onFocus={() => setHoveredIndex(segment.index)}
                        onBlur={() => setHoveredIndex(null)}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-4 rounded-full bg-surface" />
                {hoveredSegment && tooltipPosition && (
                  <div
                    className="pointer-events-none absolute z-20"
                    style={{
                      left: `${(tooltipPosition.x / CHART_SIZE) * 100}%`,
                      top: `${(tooltipPosition.y / CHART_SIZE) * 100}%`,
                      transform: `translate(${
                        tooltipAlign === "left" ? "0%" : tooltipAlign === "right" ? "-100%" : "-50%"
                      }, ${tooltipPlacement === "top" ? "-100%" : "0%"}) translateY(${tooltipPlacement === "top" ? "-8px" : "8px"})`,
                    }}
                  >
                    <div className="rounded-md border border-border bg-surface px-2 py-1 text-xs text-text shadow-sm">
                      <div className="font-medium text-text">{hoveredSegment.label}</div>
                      <div className="text-text-muted">{hoveredSegment.count} subscribers</div>
                      {hoveredSegment.growthPct != null && (
                        <div
                          className={`text-text-muted ${
                            hoveredSegment.growthPct < 0 ? "text-danger" : "text-success"
                          }`}
                        >
                          {`${hoveredSegment.growthPct > 0 ? "+" : ""}${hoveredSegment.growthPct.toFixed(1)}%`}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
          <div className="flex-1 space-y-3">
            {items.length === 0 && (
              <div className="text-sm text-text-muted">No activity yet.</div>
            )}
            {items.map((form, i) => {
              const growth = form.growthPct;
              const growthLabel = growth == null ? null : `${growth > 0 ? "+" : ""}${growth.toFixed(1)}%`;
              const showArrow = growth != null && growth > 0;
              return (
                <div
                  key={`${form.id ?? "item"}-${form.label}-${i}`}
                  className="flex items-center justify-between text-sm"
                  onMouseEnter={() => setHoveredIndex(i)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="h-2.5 w-2.5 rounded-full border-2 border-surface"
                      style={{ backgroundColor: colors[i % colors.length] }}
                    />
                    <span className="text-text-muted">{form.label}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-medium">{form.count}</span>
                    <span
                      className={`w-12 text-right text-xs ${
                        growthLabel ? (growth != null && growth < 0 ? "text-danger" : "text-success") : "text-text-muted"
                      }`}
                    >
                      {growthLabel ? `${showArrow ? "↑ " : ""}${growthLabel}` : "—"}
                    </span>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
      </div>
    </div>
  );
}
