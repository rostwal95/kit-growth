import type { BroadcastAnalyticsSummary } from "@/lib/api";

type BroadcastKpiRowProps = {
  summary?: BroadcastAnalyticsSummary | null;
};

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const formatChange = (delta: number, unit: string) => {
  if (delta === 0) {
    return `No change vs last month`;
  }
  const direction = delta > 0 ? "Up" : "Down";
  const value =
    unit === "percent"
      ? `${Math.abs(delta).toFixed(1)}%`
      : numberFormatter.format(Math.abs(delta));
  return `${direction} ${value} vs last month`;
};

const formatCurrencyChange = (deltaCents: number, currency: string) => {
  if (deltaCents === 0) {
    return "No change vs last month";
  }
  const direction = deltaCents > 0 ? "Up" : "Down";
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Math.abs(deltaCents) / 100);
  return `${direction} ${formatted} vs last month`;
};

const formatRate = (rate: number | null) => {
  if (rate == null) {
    return "—";
  }
  return `${(rate * 100).toFixed(1)}%`;
};

const formatCurrency = (amountCents: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amountCents / 100);

const toneFor = (delta: number): "success" | "warning" => {
  if (delta < 0) return "warning";
  if (delta > 0) return "success";
  return "success";
};

export default function BroadcastKpiRow({ summary }: BroadcastKpiRowProps) {
  const current = summary?.current;
  const previous = summary?.previous;
  const currency = summary?.currency || "USD";

  const sentDelta = current && previous ? current.sent - previous.sent : 0;
  const hasOpenRates =
    current?.open_rate != null && previous?.open_rate != null;
  const openDelta = hasOpenRates
    ? (current!.open_rate! - previous!.open_rate!) * 100
    : 0;
  const hasClickRates =
    current?.click_rate != null && previous?.click_rate != null;
  const clickDelta = hasClickRates
    ? (current!.click_rate! - previous!.click_rate!) * 100
    : 0;
  const revenueDelta =
    current && previous ? current.revenue_cents - previous.revenue_cents : 0;

  const metrics = [
    {
      label: "Broadcasts sent",
      value: current ? numberFormatter.format(current.sent) : "—",
      change:
        current && previous ? formatChange(sentDelta, "count") : "No data yet",
      tone: toneFor(sentDelta),
    },
    {
      label: "Avg open rate",
      value: current ? formatRate(current.open_rate) : "—",
      change: hasOpenRates ? formatChange(openDelta, "percent") : "No data yet",
      tone: toneFor(openDelta),
    },
    {
      label: "Avg click rate",
      value: current ? formatRate(current.click_rate) : "—",
      change: hasClickRates
        ? formatChange(clickDelta, "percent")
        : "No data yet",
      tone: toneFor(clickDelta),
    },
    {
      label: "Revenue",
      value: current ? formatCurrency(current.revenue_cents, currency) : "—",
      change:
        current && previous
          ? formatCurrencyChange(revenueDelta, currency)
          : "No data yet",
      tone: toneFor(revenueDelta),
    },
  ];

  return (
    <div className="grid border-y border-border sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric, index) => (
        <div
          key={metric.label}
          className={`px-1 py-5 sm:px-6 ${
            index > 0
              ? "border-t border-border sm:border-l sm:border-t-0 xl:border-l"
              : ""
          } ${index === 2 ? "sm:border-l-0 xl:border-l" : ""}`}
        >
          <div className="text-sm font-medium text-text-muted">
            {metric.label}
          </div>
          <div className="mt-2 font-[var(--font-display)] text-[30px] font-bold tracking-[-0.04em]">
            {metric.value}
          </div>
          <div
            className={`mt-1.5 text-xs font-medium ${
              metric.tone === "warning" ? "text-warning" : "text-success"
            }`}
          >
            {metric.change}
          </div>
        </div>
      ))}
    </div>
  );
}
