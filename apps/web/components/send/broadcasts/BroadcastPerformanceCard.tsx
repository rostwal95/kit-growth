import { Card } from "@/components/ui/card";
import type { BroadcastPerformance } from "@/lib/api";

type BroadcastPerformanceCardProps = {
  performance?: BroadcastPerformance | null;
};

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

export default function BroadcastPerformanceCard({
  performance,
}: BroadcastPerformanceCardProps) {
  if (!performance) {
    return (
      <Card className="p-6">
        <div className="text-sm text-text-muted">
          Latest broadcast performance
        </div>
        <div className="mt-2 text-lg font-semibold">No broadcasts sent yet</div>
        <div className="mt-6 text-sm text-text-muted">
          Send a broadcast to see delivery, opens, clicks, and unsubscribes.
        </div>
      </Card>
    );
  }

  const stats = [
    {
      label: "Delivered",
      value: numberFormatter.format(performance.delivered),
    },
    { label: "Opened", value: numberFormatter.format(performance.opened) },
    { label: "Clicked", value: numberFormatter.format(performance.clicked) },
    {
      label: "Unsubscribed",
      value: numberFormatter.format(performance.unsubscribed),
    },
  ];

  return (
    <Card className="rounded-[10px] p-6 lg:p-7">
      <div className="text-xs font-semibold text-text-muted">
        Latest broadcast performance
      </div>
      <div className="mt-2 font-[var(--font-display)] text-xl font-bold tracking-[-0.025em]">
        {performance.subject || "Untitled broadcast"}
      </div>
      <div className="mt-6 grid divide-y divide-border border-y border-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="py-4 sm:px-5 sm:first:pl-0 sm:last:pr-0"
          >
            <div className="text-xs font-medium text-text-muted">
              {stat.label}
            </div>
            <div className="mt-1.5 text-lg font-bold">{stat.value}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}
