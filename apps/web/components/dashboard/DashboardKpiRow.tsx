import { ArrowRight, ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

type DashboardKpiRowProps = {
  type: "revenue" | "subscribers";
  stats: Array<{
    label: string;
    value: string;
    change?: string | null;
    trend?: "up" | "down";
  }>;
  children?: ReactNode;
};

export default function DashboardKpiRow({ type, stats, children }: DashboardKpiRowProps) {
  const isRevenue = type === "revenue";
  const title = isRevenue ? "New revenue" : "New subscribers";
  const linkLabel = isRevenue ? "Go to purchases" : "Go to subscribers";
  const linkHref = isRevenue ? "/earn/payouts" : "/grow/subscribers";

  return (
    <div className="rounded-xl bg-surface p-6 shadow-sm">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-text">{title}</h2>
        <Link href={linkHref} className="flex items-center gap-1 text-sm font-medium text-text-muted hover:text-text">
          {linkLabel} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl bg-surface-muted p-6">
            <div className="text-xs font-medium text-text-muted">{stat.label}</div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-text">{stat.value}</span>
              {stat.change && (
                <span className={cn(
                  "flex items-center text-xs font-medium",
                  stat.trend === "up" ? "text-success" : "text-danger"
                )}>
                  {stat.trend === "down" && <ArrowDown className="mr-0.5 h-3 w-3" />}
                  {stat.trend === "up" && <ArrowUp className="mr-0.5 h-3 w-3" />}
                  {stat.change}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      {children && <div className="mt-8">{children}</div>}
    </div>
  );
}
