import { cn } from "@/lib/utils";
import { SubscriberAnalytics } from "@/lib/api";

interface SubscribersStatsProps {
  activeTab?: string;
  analytics: SubscriberAnalytics | null;
  isLoading: boolean;
}

export default function SubscribersStats({
  activeTab = "net-new",
  analytics,
  isLoading,
}: SubscribersStatsProps) {
  const totals = analytics?.totals;
  const rangeLabel = analytics ? `Last ${analytics.range.days} Days` : "Selected Range";

  const getGridCols = () => {
    if (activeTab === "engagement") return "lg:grid-cols-6";
    if (activeTab === "purchases") return "lg:grid-cols-7";
    return "lg:grid-cols-5";
  };

  const safeNumber = (value?: number | null) =>
    value === null || value === undefined ? "--" : formatNumber(value);

  const safePercent = (value?: number | null) =>
    value === null || value === undefined ? "--" : formatPercent(value);

  const safeCurrency = (value?: number | null) =>
    value === null || value === undefined ? "--" : formatCurrency(value);
  const safeRating = (value?: number | null) =>
    value === null || value === undefined ? "--" : value.toFixed(2);

  const renderContent = () => {
    if (isLoading || !totals) {
      return (
        <>
          <StatItem header="Lifetime Totals" value="--" label="Total Subscribers" />
          <StatItem header={rangeLabel} value="--" label="Avg Open Rate" />
          <StatItem value="--" label="Avg Click Rate" />
          <StatItem value="--" label="Emails Sent" />
          <StatItem header="Today" value="--" label="New Subscribers" />
        </>
      );
    }

    switch (activeTab) {
      case "engagement":
        return (
          <>
            <StatItem value={safeNumber(totals.total_subscribers)} label="Subscribers" />
            <StatItem value={safeRating(totals.average_engagement_score)} label="Average Stars" />
            <StatItem
              value={`${safeNumber(totals.customers)} (${safePercent(rate(totals.customers, totals.total_subscribers))})`}
              label="Are Customers"
            />
            <StatItem
              value={`${safeNumber(totals.never_engaged)} (${safePercent(rate(totals.never_engaged, totals.total_subscribers))})`}
              label="Have Never Engaged"
            />
            <StatItem value={safeCurrency(totals.revenue_per_subscriber_cents)} label="Revenue Per Subscriber" />
            <StatItem header="Today" value={safeNumber(totals.today.new_subscribers)} label="New Subscribers" />
          </>
        );
      case "purchases":
        return (
          <>
            <StatItem header="Totals" value={safeCurrency(totals.revenue_cents)} label="Revenue" />
            <StatItem value={safeNumber(totals.purchases)} label="Purchases" />
            <StatItem value={safeCurrency(totals.avg_order_value_cents)} label="Avg. Revenue Per Order" />
            <StatItem value={safeNumber(totals.refunds)} label="Refunds" />
            <StatItem value={safeCurrency(totals.refunded_cents)} label="Refunded" />
            <StatItem header="Today" value={safeCurrency(totals.today.revenue_cents)} label="Revenue" />
            <StatItem value={safeNumber(totals.today.purchases)} label="Purchases" />
          </>
        );
      case "unsubscribes":
        return (
          <>
            <StatItem header="Lifetime Totals" value={safeNumber(totals.total_subscribers)} label="Total Subscribers" />
            <StatItem value={safeNumber(totals.unsubscribed_subscribers)} label="Total Unsubscribes" />
            <StatItem value={safePercent(totals.unsubscribe_rate)} label="Unsubscribe Rate" />
            <StatItem value={safeNumber(totals.survey_responses)} label="Survey Responses" />
            <StatItem header="Today" value={safeNumber(totals.today.unsubscribes)} label="Unsubscribes" />
          </>
        );
      default:
        return (
          <>
            <StatItem header="Lifetime Totals" value={safeNumber(totals.total_subscribers)} label="Total Subscribers" />
            <StatItem header={rangeLabel} value={safePercent(totals.open_rate)} label="Avg Open Rate" />
            <StatItem value={safePercent(totals.click_rate)} label="Avg Click Rate" />
            <StatItem value={safeNumber(totals.emails_sent)} label="Emails Sent" />
            <StatItem header="Today" value={safeNumber(totals.today.new_subscribers)} label="New Subscribers" />
          </>
        );
    }
  };

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-px bg-border sm:grid-cols-2 overflow-hidden rounded-xl border border-border shadow-sm",
        getGridCols()
      )}
    >
      {renderContent()}
    </div>
  );
}

function StatItem({ header, value, label }: { header?: string; value: string; label: string }) {
  return (
    <div className="bg-white p-6 flex flex-col justify-between min-h-[100px]">
      {header ? (
        <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted mb-2">{header}</div>
      ) : (
        <div className="h-4 mb-2" />
      )}
      <div>
        <div className="text-2xl font-bold text-text">{value}</div>
        <div className="text-xs font-medium text-text-muted mt-1">{label}</div>
      </div>
    </div>
  );
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function formatPercent(value: number) {
  return new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 }).format(value);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value / 100);
}

function rate(numerator: number, denominator: number) {
  if (!denominator) return 0;
  return numerator / denominator;
}
