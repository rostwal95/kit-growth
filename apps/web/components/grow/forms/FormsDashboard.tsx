"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import FormsClient from "@/components/grow/forms/FormsClient";
import PageHeader from "@/components/shell/PageHeader";
import PageTabsBar from "@/components/shell/PageTabsBar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { GrowContentReport } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

const tabs = [
  { id: "Landing pages", label: "Landing pages", href: "/grow/landing-pages" },
  { id: "Forms", label: "Forms", href: "/grow/forms" },
  { id: "Incentives", label: "Incentives", href: "/grow/incentives" },
];

export default function FormsDashboard() {
  const repository = useMemo(
    () => createBrowserAppServices().growthContent,
    [],
  );
  const [report, setReport] = useState<GrowContentReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void repository
      .getReport({ type: "form" })
      .then((data) => {
        if (active) setReport(data);
      })
      .catch(() => {
        if (active) toast.error("Forms could not be loaded");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repository]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Forms"
        subtitle="Create focused signup experiences and track which placements convert."
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/grow/forms/reports">View reports</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/grow/forms/new">Create form</Link>
            </Button>
          </>
        }
      />
      <PageTabsBar tabs={tabs} active="Forms" />
      {isLoading ? (
        <div className="space-y-4" role="status" aria-label="Loading forms">
          <Skeleton className="h-24 rounded-[10px]" />
          <Skeleton className="h-72 rounded-[10px]" />
        </div>
      ) : (
        <FormsClient report={report} />
      )}
    </div>
  );
}
