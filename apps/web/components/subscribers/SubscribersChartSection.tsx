"use client";

import { useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import { Download, Filter, Menu, ChevronDown, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Filter as SubscriberFilter } from "@/app/(app)/grow/subscribers/page";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import DateRangePicker from "@/components/grow/DateRangePicker";
import { SubscriberAnalytics } from "@/lib/api";
import type { SubscriberRepository } from "@/lib/services/contracts";

const tabs = [
  { id: "net-new", label: "Net new subscribers" },
  { id: "total", label: "Total subscribers" },
  { id: "engagement", label: "Engagement" },
  { id: "deliverability", label: "Deliverability" },
  { id: "purchases", label: "Purchases" },
  { id: "unsubscribes", label: "Unsubscribes" },
];

const formatDateParam = (date: Date) => format(date, "yyyy-MM-dd");

interface SubscribersChartSectionProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  filters: SubscriberFilter[];
  setFilters: (filters: SubscriberFilter[]) => void;
  dateRange: DateRange;
  setDateRange: (range: DateRange) => void;
  analytics: SubscriberAnalytics | null;
  isLoading: boolean;
  repository: SubscriberRepository;
}

export default function SubscribersChartSection({
  activeTab,
  setActiveTab,
  filters,
  setFilters,
  dateRange,
  setDateRange,
  analytics,
  isLoading,
  repository,
}: SubscribersChartSectionProps) {
  const [showFilter, setShowFilter] = useState(false);
  const [deliverabilityType, setDeliverabilityType] = useState("Broadcasts");
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const series = useMemo(() => analytics?.series ?? [], [analytics?.series]);
  const activeFilterCount = filters.filter((filter) => filter.value).length;
  const searchFilter =
    filters.find((filter) => filter.id === "subscriber-search")?.value ?? "";

  const totalSubscribers = analytics?.totals.total_subscribers ?? 0;

  const xLabels = useMemo(() => buildXAxisLabels(series), [series]);
  const yLabels = useMemo(() => {
    const values = getChartValues(activeTab, series);
    return buildYAxisLabels(values, activeTab);
  }, [activeTab, series]);

  const handleDownload = async () => {
    if (!dateRange.from || !dateRange.to) {
      toast.error("Select a date range to export.");
      return;
    }

    try {
      const blob = await repository.exportCsv({
        createdFrom: formatDateParam(dateRange.from),
        createdTo: formatDateParam(dateRange.to),
        status: activeTab === "unsubscribes" ? "unsubscribed" : undefined,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `subscribers-${format(dateRange.from, "yyyyMMdd")}-${format(dateRange.to, "yyyyMMdd")}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("Report downloaded successfully");
    } catch {
      toast.error("Failed to download report");
    }
  };

  const handlePresetRange = (days: number) => {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - (days - 1));
    setDateRange({ from, to });
  };

  const handleAllTime = () => {
    if (analytics?.totals.earliest_subscriber_at) {
      const from = new Date(analytics.totals.earliest_subscriber_at);
      const to = new Date();
      setDateRange({ from, to });
      return;
    }
    handlePresetRange(365);
  };

  const tooltip = buildTooltip(
    activeTab,
    series,
    hoverIndex,
    deliverabilityType,
  );

  return (
    <div className="space-y-6 relative">
      {/* Tabs & Controls Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between z-10 relative">
        {/* Tabs */}
        <div className="relative z-20 flex items-center gap-6 overflow-x-auto pb-2 lg:pb-0 no-scrollbar">
          {tabs.map((tab) => (
            <div key={tab.id} className="relative flex items-center">
              <button
                type="button"
                onClick={() => {
                  setHoverIndex(null);
                  setActiveTab(tab.id);
                }}
                className={cn(
                  "flex items-center gap-1 whitespace-nowrap text-sm font-medium transition-colors",
                  activeTab === tab.id
                    ? "text-text border-b-2 border-text pb-1"
                    : "text-text-muted hover:text-text pb-1 border-b-2 border-transparent",
                )}
              >
                {tab.label}
              </button>

              {tab.id === "deliverability" &&
                activeTab === "deliverability" && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="ml-1 rounded-md p-1 text-text-muted transition-colors hover:bg-surface-muted hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                        aria-label="Choose deliverability source"
                      >
                        <ChevronDown className="h-3 w-3" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {["Broadcasts", "Sequences"].map((type) => (
                        <DropdownMenuItem
                          key={type}
                          onClick={() => setDeliverabilityType(type)}
                        >
                          <span className="flex-1">{type}</span>
                          {deliverabilityType === type ? (
                            <span className="text-xs text-sky-700">
                              Selected
                            </span>
                          ) : null}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
            </div>
          ))}
        </div>

        {/* Controls */}
        <div className="relative z-20 flex flex-wrap items-center gap-2 lg:justify-end">
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-xl"
            onClick={handleDownload}
            aria-label="Download subscriber report"
          >
            <Download className="h-4 w-4 text-text-muted" />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-9 gap-2 rounded-xl"
              >
                <span className="text-sm font-medium text-text">
                  Quick range
                </span>
                <ChevronDown className="h-3 w-3 text-text-muted" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handlePresetRange(7)}>
                7 Days
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handlePresetRange(30)}>
                30 Days
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handlePresetRange(90)}>
                90 Days
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleAllTime}>
                All Time
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="relative">
            <Button
              variant={showFilter ? "default" : "outline"}
              size="icon"
              className="relative h-9 w-9 rounded-xl"
              onClick={() => setShowFilter(!showFilter)}
              aria-label={`Filter subscribers${activeFilterCount ? ` (${activeFilterCount} active)` : ""}`}
            >
              <Filter
                className={cn(
                  "h-4 w-4",
                  showFilter ? "text-white" : "text-text-muted",
                )}
              />
              {activeFilterCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-600 px-1 text-[10px] font-semibold text-white">
                  {activeFilterCount}
                </span>
              )}
            </Button>

            {/* Filter Popover */}
            {showFilter && (
              <div className="absolute right-0 top-full z-50 mt-2 w-[min(400px,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-4 shadow-xl">
                <div className="absolute -top-2 right-3 h-4 w-4 rotate-45 border-l border-t border-border bg-surface"></div>

                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-medium text-text-muted">
                    {formatNumber(totalSubscribers)} subscribers
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFilter(false)}
                    aria-label="Close subscriber filters"
                  >
                    <X className="h-4 w-4 text-text-muted hover:text-text" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label
                      htmlFor="subscriber-filter-search"
                      className="text-sm font-medium text-text"
                    >
                      Search this audience
                    </label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                      <Input
                        id="subscriber-filter-search"
                        value={searchFilter}
                        onChange={(event) => {
                          const value = event.target.value;
                          const remaining = filters.filter(
                            (filter) => filter.id !== "subscriber-search",
                          );
                          setFilters(
                            value
                              ? [
                                  ...remaining,
                                  {
                                    id: "subscriber-search",
                                    type: "search",
                                    value,
                                  },
                                ]
                              : remaining,
                          );
                        }}
                        placeholder="Name, email, or signup source"
                        className="rounded-xl pl-9"
                      />
                    </div>
                    <p className="text-xs leading-5 text-text-muted">
                      Results update immediately across the subscriber table.
                    </p>
                  </div>
                  <div className="flex justify-end gap-2 border-t border-border pt-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFilters([])}
                      disabled={activeFilterCount === 0}
                    >
                      Clear
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setShowFilter(false)}
                    >
                      Done
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <DateRangePicker value={dateRange} onChange={setDateRange} />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9 rounded-xl"
                aria-label="Subscriber view options"
              >
                <Menu className="h-4 w-4 text-text-muted" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleDownload}>
                Export current view
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setFilters([]);
                  setActiveTab("net-new");
                  handlePresetRange(30);
                  toast.success("Subscriber view reset");
                }}
              >
                Reset view
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Chart Area */}
      <div className="relative h-[400px] w-full overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-sm">
        {/* Y-axis labels */}
        <YAxisLabels labels={yLabels} />

        {/* Grid lines */}
        <div className="absolute left-12 right-6 top-6 bottom-12 flex flex-col justify-between pointer-events-none">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-px w-full bg-border/40" />
          ))}
        </div>

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-text-muted">
            Loading chart data...
          </div>
        )}

        {!isLoading && series.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-text-muted">
            No data available for this range.
          </div>
        )}

        {/* Chart Content */}
        <div className="absolute left-12 right-6 top-6 bottom-12 pt-4">
          {activeTab === "net-new" && (
            <BarsChart
              values={series.map((item) => item.net_new)}
              colorClass="bg-brand"
              hoverIndex={hoverIndex}
              setHoverIndex={setHoverIndex}
              showLine
            />
          )}
          {activeTab === "total" && (
            <LineChart
              values={series.map((item) => item.total_subscribers)}
              colorClass="text-brand"
              hoverIndex={hoverIndex}
              setHoverIndex={setHoverIndex}
            />
          )}
          {activeTab === "engagement" && (
            <EngagementChart
              values={series.map((item) => item.opens + item.clicks)}
              hoverIndex={hoverIndex}
              setHoverIndex={setHoverIndex}
            />
          )}
          {activeTab === "deliverability" && (
            <DeliverabilityChart
              series={series}
              hoverIndex={hoverIndex}
              setHoverIndex={setHoverIndex}
            />
          )}
          {activeTab === "purchases" && (
            <BarsChart
              values={series.map((item) => item.purchases)}
              colorClass="bg-indigo-300"
              hoverIndex={hoverIndex}
              setHoverIndex={setHoverIndex}
            />
          )}
          {activeTab === "unsubscribes" && (
            <BarsChart
              values={series.map((item) => item.unsubscribes)}
              colorClass="bg-success"
              hoverIndex={hoverIndex}
              setHoverIndex={setHoverIndex}
            />
          )}
        </div>

        {tooltip && (
          <ChartTooltip
            content={tooltip.content}
            index={tooltip.index}
            count={series.length}
          />
        )}

        {/* X-axis labels */}
        <div className="absolute bottom-4 left-12 right-6 flex justify-between text-[10px] text-text-muted">
          {xLabels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function YAxisLabels({ labels }: { labels: string[] }) {
  return (
    <div className="absolute left-6 top-6 bottom-12 flex flex-col justify-between text-xs text-text-muted">
      {labels.map((label, index) => (
        <span key={`${label}-${index}`}>{label}</span>
      ))}
    </div>
  );
}

function BarsChart({
  values,
  colorClass,
  hoverIndex,
  setHoverIndex,
  showLine = false,
}: {
  values: number[];
  colorClass: string;
  hoverIndex: number | null;
  setHoverIndex: (index: number | null) => void;
  showLine?: boolean;
}) {
  const max = Math.max(1, ...values.map((val) => Math.abs(val)));
  const linePath = showLine ? buildLinePath(values, max) : "";

  return (
    <div className="relative h-full w-full flex items-end justify-between gap-1">
      {values.map((val, i) => (
        <div
          key={i}
          className="group relative flex h-full w-full flex-col justify-end"
          onMouseEnter={() => setHoverIndex(i)}
          onMouseLeave={() => setHoverIndex(null)}
        >
          <div
            className={cn(
              "w-full rounded-t-sm transition-all",
              colorClass,
              hoverIndex === i && "opacity-80",
            )}
            style={{ height: `${(Math.abs(val) / max) * 100}%` }}
          />
        </div>
      ))}
      {showLine && (
        <svg
          className="absolute inset-0 h-full w-full pointer-events-none overflow-visible"
          preserveAspectRatio="none"
        >
          <path
            d={linePath}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="opacity-80 text-text"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}
    </div>
  );
}

function LineChart({
  values,
  colorClass,
  hoverIndex,
  setHoverIndex,
}: {
  values: number[];
  colorClass: string;
  hoverIndex: number | null;
  setHoverIndex: (index: number | null) => void;
}) {
  const max = Math.max(1, ...values);
  const linePath = buildLinePath(values, max);
  const areaPath = buildAreaPath(values, max);

  return (
    <div
      className="relative h-full w-full"
      data-active-index={hoverIndex ?? undefined}
    >
      <svg
        className="absolute inset-0 h-full w-full overflow-visible"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="totalGradient" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              className={colorClass}
              stopColor="currentColor"
              stopOpacity="0.15"
            />
            <stop
              offset="100%"
              className={colorClass}
              stopColor="currentColor"
              stopOpacity="0"
            />
          </linearGradient>
        </defs>
        <path
          d={linePath}
          fill="none"
          className={colorClass}
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        <path d={areaPath} fill="url(#totalGradient)" className="opacity-70" />
      </svg>
      <div className="absolute inset-0 flex items-end justify-between">
        {values.map((_, i) => (
          <div
            key={i}
            className="h-full w-full"
            onMouseEnter={() => setHoverIndex(i)}
            onMouseLeave={() => setHoverIndex(null)}
          />
        ))}
      </div>
    </div>
  );
}

function EngagementChart({
  values,
  hoverIndex,
  setHoverIndex,
}: {
  values: number[];
  hoverIndex: number | null;
  setHoverIndex: (index: number | null) => void;
}) {
  return (
    <div className="relative h-full w-full">
      <LineChart
        values={values}
        colorClass="text-success"
        hoverIndex={hoverIndex}
        setHoverIndex={setHoverIndex}
      />
      <div className="absolute bottom-0 w-full flex justify-between px-12 text-xs text-text-muted">
        <span>1 Star</span>
        <span>2 Stars</span>
        <span>3 Stars</span>
        <span>4 Stars</span>
        <span>5 Stars</span>
      </div>
    </div>
  );
}

function DeliverabilityChart({
  series,
  hoverIndex,
  setHoverIndex,
}: {
  series: SubscriberAnalytics["series"];
  hoverIndex: number | null;
  setHoverIndex: (index: number | null) => void;
}) {
  return (
    <div className="relative h-full w-full flex items-end justify-between gap-1">
      {series.map((item, i) => {
        const total = item.emails_sent + item.failed;
        const sentPct = total ? (item.emails_sent / total) * 100 : 0;
        const failedPct = total ? (item.failed / total) * 100 : 0;
        return (
          <div
            key={item.day}
            className={cn(
              "group relative flex h-full w-full flex-col justify-end gap-[1px] transition-opacity",
              hoverIndex !== null && hoverIndex !== i && "opacity-55",
            )}
            onMouseEnter={() => setHoverIndex(i)}
            onMouseLeave={() => setHoverIndex(null)}
          >
            <div
              className="w-full bg-indigo-400"
              style={{ height: `${sentPct}%` }}
            />
            <div
              className="w-full bg-indigo-300"
              style={{ height: `${failedPct}%` }}
            />
          </div>
        );
      })}

      <div className="absolute right-[-24px] top-0 bottom-0 flex flex-col justify-between text-[10px] text-text-muted">
        <span>100%</span>
        <span>75%</span>
        <span>50%</span>
        <span>25%</span>
        <span>0%</span>
      </div>
    </div>
  );
}

function ChartTooltip({
  content,
  index,
  count,
}: {
  content: string;
  index: number;
  count: number;
}) {
  const left = count > 1 ? (index / (count - 1)) * 100 : 0;
  const clampedLeft = Math.min(96, Math.max(4, left));
  const alignment = left < 12 ? "left" : left > 88 ? "right" : "center";
  const translate =
    alignment === "left"
      ? "translateX(0)"
      : alignment === "right"
        ? "translateX(-100%)"
        : "translateX(-50%)";
  return (
    <div
      className="absolute top-4 z-20 max-w-[240px] rounded-md border border-border bg-surface px-3 py-2 text-xs text-text shadow-md"
      style={{ left: `${clampedLeft}%`, transform: translate }}
    >
      {content}
    </div>
  );
}

function buildXAxisLabels(series: SubscriberAnalytics["series"]) {
  if (series.length === 0) {
    return [] as string[];
  }
  if (series.length <= 6) {
    return series.map((item) => format(new Date(item.day), "MMM d, yyyy"));
  }

  const labels: string[] = [];
  const steps = 5;
  for (let i = 0; i <= steps; i += 1) {
    const index = Math.round((i / steps) * (series.length - 1));
    labels.push(format(new Date(series[index].day), "MMM d, yyyy"));
  }
  return labels;
}

function getChartValues(tab: string, series: SubscriberAnalytics["series"]) {
  switch (tab) {
    case "net-new":
      return series.map((item) => item.net_new);
    case "total":
      return series.map((item) => item.total_subscribers);
    case "engagement":
      return series.map((item) => item.opens + item.clicks);
    case "deliverability":
      return series.map((item) => item.failed);
    case "purchases":
      return series.map((item) => item.purchases);
    case "unsubscribes":
      return series.map((item) => item.unsubscribes);
    default:
      return series.map((item) => item.net_new);
  }
}

function buildYAxisLabels(values: number[], tab: string) {
  if (tab === "deliverability") {
    return ["100%", "75%", "50%", "25%", "0%"];
  }
  if (values.length === 0) {
    return ["0", "0", "0", "0", "0"];
  }

  let min = Math.min(...values);
  const max = Math.max(...values);

  if (min === max) {
    min = 0;
  }

  const range = Math.max(1, max - min);
  const step = range / 4;

  return Array.from({ length: 5 }).map((_, i) => {
    const value = max - step * i;
    if (tab === "deliverability") {
      return `${Math.round((value / Math.max(1, max)) * 100)}%`;
    }
    return formatNumber(Math.round(value));
  });
}

function buildLinePath(values: number[], max: number) {
  if (values.length === 0) return "";
  const width = 100;
  const height = 100;
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  return values
    .map((value, index) => {
      const x = step * index;
      const y = height - (value / max) * height;
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
}

function buildAreaPath(values: number[], max: number) {
  if (values.length === 0) return "";
  const linePath = buildLinePath(values, max);
  return `${linePath} L 100 100 L 0 100 Z`;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function buildTooltip(
  tab: string,
  series: SubscriberAnalytics["series"],
  hoverIndex: number | null,
  deliverabilityType: string,
) {
  if (hoverIndex === null || !series[hoverIndex]) {
    return null;
  }

  const point = series[hoverIndex];
  const dateLabel = format(new Date(point.day), "MMM d, yyyy");

  switch (tab) {
    case "net-new":
      return {
        index: hoverIndex,
        content: `${dateLabel} · Net new: ${formatNumber(point.net_new)}`,
      };
    case "total":
      return {
        index: hoverIndex,
        content: `${dateLabel} · Total: ${formatNumber(point.total_subscribers)}`,
      };
    case "engagement":
      return {
        index: hoverIndex,
        content: `${dateLabel} · Engagements: ${formatNumber(point.opens + point.clicks)}`,
      };
    case "deliverability": {
      const total = point.emails_sent + point.failed;
      const rate = total
        ? ((point.emails_sent / total) * 100).toFixed(1)
        : "0.0";
      return {
        index: hoverIndex,
        content: `${dateLabel} · ${deliverabilityType}: ${formatNumber(point.emails_sent)} sent, ${formatNumber(point.failed)} failed (${rate}%)`,
      };
    }
    case "purchases":
      return {
        index: hoverIndex,
        content: `${dateLabel} · Purchases: ${formatNumber(point.purchases)}`,
      };
    case "unsubscribes":
      return {
        index: hoverIndex,
        content: `${dateLabel} · Unsubscribes: ${formatNumber(point.unsubscribes)}`,
      };
    default:
      return null;
  }
}
