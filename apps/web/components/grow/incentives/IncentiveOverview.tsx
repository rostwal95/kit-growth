import { Card } from "@/components/ui/card";

type IncentiveOverviewItem = {
  id: string;
  name: string;
  status?: string | null;
  conversion_rate?: number | null;
  reward?: string | null;
};

type IncentiveOverviewProps = {
  items: IncentiveOverviewItem[];
};

const formatStatus = (value?: string | null) => {
  if (!value) return "Draft";
  return value.charAt(0).toUpperCase() + value.slice(1);
};

const formatConversion = (value?: number | null) => {
  if (value == null) return "—";
  return `${value.toFixed(1)}%`;
};

export default function IncentiveOverview({ items }: IncentiveOverviewProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-sm text-text-muted">
        No incentives available yet.
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {items.map((incentive) => (
        <Card key={incentive.id} className="p-6">
          <div className="flex items-center justify-between">
            <div className="text-sm text-text-muted">Incentive</div>
            <span className="rounded-full border border-border px-3 py-1 text-xs text-text-muted">
              {formatStatus(incentive.status)}
            </span>
          </div>
          <div className="mt-3 text-lg font-semibold">{incentive.name}</div>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Reward</span>
              <span className="font-medium">{incentive.reward || "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-text-muted">Conversion</span>
              <span className="font-medium">
                {formatConversion(incentive.conversion_rate)}
              </span>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
