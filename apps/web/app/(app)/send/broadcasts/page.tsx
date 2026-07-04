import { Button } from "@/components/ui/button";
import PageHeader from "@/components/shell/PageHeader";
import PageTabsBar from "@/components/shell/PageTabsBar";
import BroadcastsClient from "@/components/send/broadcasts/BroadcastsClient";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";
import Link from "next/link";
import type {
  BroadcastAnalyticsSummary,
  BroadcastPerformance,
  Broadcast,
} from "@/lib/api";
import {
  DEMO_BROADCASTS,
  DEMO_BROADCAST_SUMMARY,
  DEMO_LATEST_BROADCAST_PERFORMANCE,
} from "@/lib/demo/broadcasts";
import { isDemoRuntime } from "@/lib/runtime";
import { getServerApi } from "@/lib/serverApi";

const tabs = ["All", "Drafts", "Scheduled", "Processing", "Published"];

type BroadcastsPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
    tab?: string;
  }>;
};

export default async function BroadcastsPage({
  searchParams,
}: BroadcastsPageProps) {
  const { state, tab } = await searchParams;
  const activeTab = tab || "All";

  if (state === "permission") {
    return (
      <PermissionDenied
        title="Sending is disabled"
        body="You don't have permission to send emails from this account."
        primaryLabel="Request access"
        secondaryLabel="Save draft"
      />
    );
  }

  let broadcasts: Broadcast[] = [];
  let summary: BroadcastAnalyticsSummary | null = null;
  let performance: BroadcastPerformance | null = null;

  if (isDemoRuntime()) {
    broadcasts = DEMO_BROADCASTS;
    summary = DEMO_BROADCAST_SUMMARY;
    performance = DEMO_LATEST_BROADCAST_PERFORMANCE;
  } else {
    const api = await getServerApi();
    try {
      [broadcasts, summary, performance] = await Promise.all([
        api.getBroadcasts(),
        api.getBroadcastSummary(),
        api.getLatestBroadcastPerformance(),
      ]);
    } catch {
      broadcasts = [];
      summary = null;
      performance = null;
    }
  }

  if (state === "empty" || broadcasts.length === 0) {
    return (
      <EmptyState
        eyebrow="Broadcasts"
        title="No broadcasts sent yet"
        body="Send your first broadcast to engage your audience."
        primaryLabel="New broadcast"
        secondaryLabel="Browse templates"
        primaryHref="/send/broadcasts/new"
      />
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Broadcasts"
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/send/broadcasts/reports">View reports</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/send/broadcasts/new">New broadcast</Link>
            </Button>
          </>
        }
      />
      <PageTabsBar tabs={tabs} active={activeTab} basePath="/send/broadcasts" />
      <BroadcastsClient
        broadcasts={broadcasts}
        activeTab={activeTab}
        summary={summary}
        performance={performance}
      />
    </div>
  );
}
