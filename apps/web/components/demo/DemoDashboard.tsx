"use client";

import { useEffect, useState } from "react";
import DashboardOverview from "@/components/dashboard/DashboardOverview";
import DashboardLoading from "@/components/states/DashboardLoading";
import DashboardError from "@/components/states/DashboardError";
import type { DashboardData } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

export default function DemoDashboard() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const services = createBrowserAppServices();

    services.dashboard
      .getDashboard()
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    const handleReset = () => {
      void services.dashboard.getDashboard().then((data) => {
        if (active) setDashboard(data);
      });
    };
    window.addEventListener("kit-demo-reset", handleReset);

    return () => {
      active = false;
      window.removeEventListener("kit-demo-reset", handleReset);
    };
  }, []);

  if (failed) return <DashboardError />;
  if (!dashboard) return <DashboardLoading />;
  return <DashboardOverview dashboard={dashboard} />;
}
