import type { RecommendationAnalyticsSummary } from "@/lib/api";

interface StatCardProps {
  title: string;
  value: string;
  subtext?: string;
}

function StatCard({ title, value, subtext }: StatCardProps) {
  return (
    <div className="min-w-0 py-4 pr-5">
      <p className="truncate text-xs font-medium text-text-muted">{title}</p>
      <p className="mt-1 truncate text-2xl font-semibold tracking-tight text-text">
        {value}
      </p>
      {subtext ? (
        <p className="mt-1 truncate text-xs text-text-muted">{subtext}</p>
      ) : null}
    </div>
  );
}

type RecommendationsStatsProps = {
  summary?: RecommendationAnalyticsSummary | null;
};

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const formatPercent = (value?: number | null) => {
  if (value == null) {
    return "—";
  }
  return `${(value * 100).toFixed(2)}%`;
};

export default function RecommendationsStats({
  summary,
}: RecommendationsStatsProps) {
  const totals = summary?.totals;
  return (
    <div className="grid border-y border-border sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-border [&>*:not(:first-child)]:lg:pl-5">
      <StatCard
        title="Recommending me"
        value={totals ? numberFormatter.format(totals.recommending_me) : "—"}
      />
      <StatCard
        title="Views"
        value={totals ? numberFormatter.format(totals.views) : "—"}
      />
      <StatCard
        title="Subscribers"
        value={totals ? numberFormatter.format(totals.subscribers) : "—"}
      />
      <StatCard
        title="Conversion rate"
        value={formatPercent(summary?.conversion_rate)}
      />
    </div>
  );
}
