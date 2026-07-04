import { Card } from "@/components/ui/card";
import { DashboardEmailPerformance } from "@/lib/api";

type EmailPerformanceSummaryProps = {
  summary: DashboardEmailPerformance;
};

const formatPercent = (value?: number | null) => {
  if (value == null) return "--";
  return `${(value * 100).toFixed(2)}%`;
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);

export default function EmailPerformanceSummary({ summary }: EmailPerformanceSummaryProps) {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-text">Email performance (last {summary.period_days} days)</h3>
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-6 bg-surface">
          <div className="text-sm font-medium text-text-muted">Average open rate</div>
          <div className="mt-2 text-3xl font-bold text-text">{formatPercent(summary.average_open_rate)}</div>
        </Card>
        <Card className="p-6 bg-surface">
          <div className="text-sm font-medium text-text-muted">Average click rate</div>
          <div className="mt-2 text-3xl font-bold text-text">{formatPercent(summary.average_click_rate)}</div>
        </Card>
        <Card className="p-6 bg-surface">
          <div className="text-sm font-medium text-text-muted">Total emails sent</div>
          <div className="mt-2 text-3xl font-bold text-text">{formatNumber(summary.total_sent)}</div>
        </Card>
      </div>
    </div>
  );
}
