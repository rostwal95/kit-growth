"use client";

import { useEffect, useState } from "react";
import DashboardOverview from "@/components/dashboard/DashboardOverview";
import DashboardError from "@/components/states/DashboardError";
import DashboardLoading from "@/components/states/DashboardLoading";
import type { DashboardData } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

export default function ApiDashboard() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void createBrowserAppServices()
      .dashboard.getDashboard()
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, []);

  if (failed) return <DashboardError />;
  if (!dashboard) return <DashboardLoading />;
  return <DashboardOverview dashboard={dashboard} />;
}
