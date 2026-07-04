import type { GrowContentReport } from "@/lib/api";

type FormsKpiRowProps = {
  report?: GrowContentReport | null;
};

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const formatNumber = (value?: number | null) =>
  value == null ? "—" : numberFormatter.format(value);

const formatPercent = (value?: number | null) =>
  value == null ? "—" : `${value.toFixed(1)}%`;

export default function FormsKpiRow({ report }: FormsKpiRowProps) {
  const totals = report?.totals;
  const series = report?.series ?? [];
  const items = report?.items ?? [];
  const totalVisitors = series.reduce((sum, point) => sum + point.visitors, 0);
  const totalSubscribers = totals?.last_30_days ?? totals?.total ?? 0;
  const conversionRate =
    totalVisitors > 0 ? (totalSubscribers / totalVisitors) * 100 : null;
  const topForm = items.reduce(
    (top, item) => (item.subscribers > (top?.subscribers ?? 0) ? item : top),
    null as (typeof items)[number] | null,
  );

  const metrics = [
    {
      label: "Form submissions",
      value: totals ? formatNumber(totalSubscribers) : "—",
      change: totals ? `Total: ${formatNumber(totals.total)}` : "No data yet",
    },
    {
      label: "Average CVR",
      value: formatPercent(conversionRate),
      change:
        totalVisitors > 0
          ? `Visitors: ${formatNumber(totalVisitors)}`
          : "No data yet",
    },
    {
      label: "Top form",
      value: topForm ? topForm.name : "—",
      change: topForm
        ? `${formatNumber(topForm.subscribers)} submissions`
        : "No data yet",
    },
    {
      label: "Total visitors",
      value: totalVisitors > 0 ? formatNumber(totalVisitors) : "—",
      change: "Last 30 days",
    },
  ];

  return (
    <div className="grid border-y border-border sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric, index) => (
        <div
          key={metric.label}
          className={`py-5 sm:px-5 ${
            index > 0 ? "border-t border-border sm:border-l sm:border-t-0" : ""
          } ${index === 2 ? "sm:border-l-0 xl:border-l" : ""}`}
        >
          <p className="text-sm font-medium text-text-muted">{metric.label}</p>
          <p className="mt-2 truncate font-[var(--font-display)] text-2xl font-bold tracking-[-0.035em]">
            {metric.value}
          </p>
          <p className="mt-1.5 text-xs text-text-muted">{metric.change}</p>
        </div>
      ))}
    </div>
  );
}
