import {
  BarChart3,
  Box,
  ChevronDown,
  FileCode,
  LayoutTemplate,
  Megaphone,
  PanelTop,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import WelcomeGreeting from "@/components/dashboard/WelcomeGreeting";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import DashboardKpiRow from "@/components/dashboard/DashboardKpiRow";
import TopFormsDonut from "@/components/dashboard/TopFormsDonut";
import RecentSubscribersList from "@/components/dashboard/RecentSubscribersList";
import EmailPerformanceSummary from "@/components/dashboard/EmailPerformanceSummary";
import RecentBroadcastChart from "@/components/dashboard/RecentBroadcastChart";
import SubscriberScoringChart from "@/components/dashboard/SubscriberScoringChart";
import type { DashboardData } from "@/lib/api";
import { isDemoRuntime } from "@/lib/runtime";
import ActivationChecklist from "@/components/experiments/ActivationChecklist";

type KpiStat = {
  label: string;
  value: string;
  change?: string | null;
  trend?: "up" | "down";
};

export default function DashboardOverview({
  dashboard,
}: {
  dashboard: DashboardData;
}) {
  const demoRuntime = isDemoRuntime();
  const currency = dashboard.revenue.currency || "USD";
  const currencyFormatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  });
  const numberFormatter = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  });
  const formatCurrency = (cents: number) =>
    currencyFormatter.format(cents / 100);
  const formatNumber = (value: number) => numberFormatter.format(value);
  const percentChange = (current: number, previous: number) => {
    if (previous <= 0) return null;
    return ((current - previous) / previous) * 100;
  };
  const formatChange = (value?: number | null) => {
    if (value == null || value === 0) return null;
    return `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;
  };
  const trendFor = (value?: number | null): "up" | "down" | undefined => {
    if (value == null || value === 0) return undefined;
    return value > 0 ? "up" : "down";
  };

  const revenueChange7 = percentChange(
    dashboard.revenue.last_7_days_cents,
    dashboard.revenue.prev_7_days_cents,
  );
  const revenueChange30 = percentChange(
    dashboard.revenue.last_30_days_cents,
    dashboard.revenue.prev_30_days_cents,
  );
  const subscriberChange7 = percentChange(
    dashboard.subscribers.last_7_days,
    dashboard.subscribers.prev_7_days,
  );
  const subscriberChange30 = percentChange(
    dashboard.subscribers.last_30_days,
    dashboard.subscribers.prev_30_days,
  );

  const revenueStats: KpiStat[] = [
    {
      label: "Today",
      value: formatCurrency(dashboard.revenue.today_cents),
      change: null,
    },
    {
      label: "Past 7 days",
      value: formatCurrency(dashboard.revenue.last_7_days_cents),
      change: formatChange(revenueChange7),
      trend: trendFor(revenueChange7),
    },
    {
      label: "Past 30 days",
      value: formatCurrency(dashboard.revenue.last_30_days_cents),
      change: formatChange(revenueChange30),
      trend: trendFor(revenueChange30),
    },
    {
      label: "Total",
      value: formatCurrency(dashboard.revenue.total_cents),
      change: null,
    },
  ];

  const subscriberStats: KpiStat[] = [
    {
      label: "Today",
      value: formatNumber(dashboard.subscribers.today),
      change: null,
    },
    {
      label: "Past 7 days",
      value: formatNumber(dashboard.subscribers.last_7_days),
      change: formatChange(subscriberChange7),
      trend: trendFor(subscriberChange7),
    },
    {
      label: "Past 30 days",
      value: formatNumber(dashboard.subscribers.last_30_days),
      change: formatChange(subscriberChange30),
      trend: trendFor(subscriberChange30),
    },
    {
      label: "Total",
      value: formatNumber(dashboard.subscribers.total),
      change: null,
    },
  ];

  const topItems = dashboard.top_content.map((item) => ({
    id: item.id,
    label: item.name,
    count: item.subscribers,
    growthPct: item.growth_pct ?? null,
  }));

  return (
    <>
      <div className="relative left-[calc(-50vw+50%)] -mt-8 mb-8 w-screen border-b border-border bg-surface">
        <div className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <WelcomeGreeting />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                asChild
                variant={demoRuntime ? "default" : "outline"}
                size="sm"
              >
                <Link href="/automations/integrations?app=welcome-sequence-health">
                  Try Welcome Sequence Health
                </Link>
              </Button>
              {!demoRuntime ? (
                <>
                  <Button variant="outline" size="sm" className="gap-2" asChild>
                    <Link href="/dashboard/insights">
                      Insights <BarChart3 className="h-4 w-4" />
                    </Link>
                  </Button>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="sm"
                        className="gap-2 bg-black text-white hover:bg-gray-800"
                      >
                        Create a new <ChevronDown className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56 p-2">
                      <DropdownMenuItem
                        asChild
                        className="cursor-pointer gap-3 p-3"
                      >
                        <Link
                          href="/send/broadcasts/new"
                          className="flex items-center gap-3"
                        >
                          <Megaphone className="h-4 w-4" />
                          <span>Broadcast</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        asChild
                        className="cursor-pointer gap-3 p-3"
                      >
                        <Link
                          href="/grow/forms"
                          className="flex items-center gap-3"
                        >
                          <LayoutTemplate className="h-4 w-4" />
                          <span>Form</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        asChild
                        className="cursor-pointer gap-3 p-3"
                      >
                        <Link
                          href="/grow/landing-pages"
                          className="flex items-center gap-3"
                        >
                          <PanelTop className="h-4 w-4" />
                          <span>Landing page</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        asChild
                        className="cursor-pointer gap-3 p-3"
                      >
                        <Link
                          href="/send/snippets"
                          className="flex items-center gap-3"
                        >
                          <Box className="h-4 w-4" />
                          <span>Snippet</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        asChild
                        className="cursor-pointer gap-3 p-3"
                      >
                        <Link
                          href="/send/templates"
                          className="flex items-center gap-3"
                        >
                          <FileCode className="h-4 w-4" />
                          <span>Email template</span>
                        </Link>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-8">
        <ActivationChecklist dashboard={dashboard} />
        <DashboardKpiRow type="revenue" stats={revenueStats} />
        <DashboardKpiRow type="subscribers" stats={subscriberStats}>
          <div className="grid gap-8 lg:grid-cols-2">
            <TopFormsDonut items={topItems} />
            <RecentSubscribersList subscribers={dashboard.recent_subscribers} />
          </div>
        </DashboardKpiRow>
        <div className="grid gap-8 lg:grid-cols-2">
          <RecentBroadcastChart broadcasts={dashboard.broadcasts} />
          <SubscriberScoringChart scores={dashboard.engagement_scores} />
        </div>
        <EmailPerformanceSummary summary={dashboard.email_performance} />
      </div>
    </>
  );
}
