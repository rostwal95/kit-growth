"use client";

import { useEffect, useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import SubscribersStats from "@/components/subscribers/SubscribersStats";
import SubscribersChartSection from "@/components/subscribers/SubscribersChartSection";
import { Filter } from "@/app/(app)/grow/subscribers/page";
import { SubscriberAnalytics } from "@/lib/api";
import { toast } from "sonner";
import type { SubscriberRepository } from "@/lib/services/contracts";

const formatDateParam = (date: Date) => format(date, "yyyy-MM-dd");

interface SubscribersDashboardProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  filters: Filter[];
  setFilters: (filters: Filter[]) => void;
  refreshKey?: number;
  repository: SubscriberRepository;
}

export default function SubscribersDashboard({
  activeTab,
  setActiveTab,
  filters,
  setFilters,
  refreshKey = 0,
  repository,
}: SubscribersDashboardProps) {
  const [analytics, setAnalytics] = useState<SubscriberAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const defaultRange = useMemo<DateRange>(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - 30);
    return { from, to };
  }, []);
  const [dateRange, setDateRange] = useState<DateRange>(defaultRange);

  useEffect(() => {
    const fetchAnalytics = async () => {
      if (!dateRange.from || !dateRange.to) {
        return;
      }
      setIsLoading(true);
      try {
        const data = await repository.getAnalytics({
          start: formatDateParam(dateRange.from),
          end: formatDateParam(dateRange.to),
        });
        setAnalytics(data);
      } catch {
        toast.error("Failed to load subscriber analytics");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, [dateRange.from, dateRange.to, refreshKey, repository]);

  return (
    <div className="space-y-8">
      {/* Chart Section */}
      <SubscribersChartSection
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        filters={filters}
        setFilters={setFilters}
        dateRange={dateRange}
        setDateRange={setDateRange}
        analytics={analytics}
        isLoading={isLoading}
        repository={repository}
      />

      {/* Stats Row */}
      <SubscribersStats
        activeTab={activeTab}
        analytics={analytics}
        isLoading={isLoading}
      />
    </div>
  );
}
