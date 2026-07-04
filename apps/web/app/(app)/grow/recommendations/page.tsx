"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RecommendationsStats from "@/components/grow/recommendations/RecommendationsStats";
import RecommendationsList from "@/components/grow/recommendations/RecommendationsList";
import RecommendationsTabs from "@/components/grow/recommendations/RecommendationsTabs";
import AddRecommendationModal from "@/components/grow/recommendations/AddRecommendationModal";
import RecommendationsSettingsModal from "@/components/grow/recommendations/RecommendationsSettingsModal";
import PageHeader from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Activity,
  MoreHorizontal,
  PenLine,
  Settings,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { RecommendationAnalyticsSummary, Recommendation } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

export default function GrowRecommendationsPage() {
  const repository = useMemo(
    () => createBrowserAppServices().recommendations,
    [],
  );
  const [activeTab, setActiveTab] = useState("incoming");
  const [recommendationType, setRecommendationType] = useState<"free" | "paid">(
    "free",
  );
  const [showBanner, setShowBanner] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [stats, setStats] = useState<RecommendationAnalyticsSummary | null>(
    null,
  );
  const [statsError, setStatsError] = useState(false);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [listError, setListError] = useState(false);
  const [isLoadingList, setIsLoadingList] = useState(true);

  useEffect(() => {
    let isMounted = true;
    repository
      .getStats()
      .then((data) => {
        if (!isMounted) return;
        setStats(data);
        setStatsError(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setStatsError(true);
      });
    return () => {
      isMounted = false;
    };
  }, [repository]);

  const loadRecommendations = useCallback(async () => {
    setIsLoadingList(true);
    try {
      const response = await repository.list();
      setRecommendations(response);
      setListError(false);
    } catch {
      setListError(true);
    } finally {
      setIsLoadingList(false);
    }
  }, [repository]);

  useEffect(() => {
    let isMounted = true;
    repository
      .list()
      .then((response) => {
        if (!isMounted) return;
        setRecommendations(response);
        setListError(false);
      })
      .catch(() => {
        if (isMounted) setListError(true);
      })
      .finally(() => {
        if (isMounted) setIsLoadingList(false);
      });
    return () => {
      isMounted = false;
    };
  }, [repository]);

  return (
    <div className="space-y-8 pb-12">
      <PageHeader
        title="Recommendations"
        subtitle="Grow through trusted creator partnerships and understand which introductions convert."
      />

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <RecommendationsTabs
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-md border border-border bg-surface p-1">
              <button
                type="button"
                aria-pressed={recommendationType === "free"}
                onClick={() => setRecommendationType("free")}
                className={`rounded px-3 py-1 text-sm font-medium ${recommendationType === "free" ? "bg-surface-muted text-text" : "text-text-muted hover:text-text"}`}
              >
                Free
              </button>
              <button
                type="button"
                aria-pressed={recommendationType === "paid"}
                onClick={() => setRecommendationType("paid")}
                className={`rounded px-3 py-1 text-sm font-medium ${recommendationType === "paid" ? "bg-surface-muted text-text" : "text-text-muted hover:text-text"}`}
              >
                Paid
              </button>
            </div>
            <AddRecommendationModal onCreated={loadRecommendations} />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setIsSettingsOpen(true)}>
                  <Settings className="mr-2 h-4 w-4" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsSettingsOpen(true)}>
                  <PenLine className="mr-2 h-4 w-4" />
                  Customize
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <RecommendationsSettingsModal
              open={isSettingsOpen}
              onOpenChange={setIsSettingsOpen}
            />

            <Badge
              variant="outline"
              className="gap-1.5 border-success-border bg-success-soft text-success"
            >
              <Activity className="size-3" aria-hidden="true" /> Network active
            </Badge>
          </div>
        </div>

        {/* Banner */}
        {showBanner && (
          <div className="flex items-center justify-between rounded-[10px] border border-warning-border bg-warning-soft p-4 text-text">
            <div className="flex items-center gap-2">
              <TriangleAlert
                className="size-4 text-warning"
                aria-hidden="true"
              />
              <span className="font-medium">
                Give your creator recommendations an additional boost!
              </span>
            </div>
            <div className="flex items-center gap-4">
              <Button variant="outline" className="bg-surface" asChild>
                <Link href="/learn/docs">Learn More</Link>
              </Button>
              <button
                type="button"
                aria-label="Dismiss recommendation tip"
                className="rounded-md p-1 text-text-muted hover:bg-surface hover:text-text"
                onClick={() => setShowBanner(false)}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {activeTab === "incoming" && (
          <>
            <RecommendationsStats summary={stats} />
            {statsError ? (
              <div className="rounded-[10px] border border-warning-border bg-warning-soft p-3 text-xs text-warning">
                Recommendation analytics are unavailable right now.
              </div>
            ) : null}

            <div className="space-y-4">
              <Badge variant="secondary">Forms placement</Badge>
              {isLoadingList ? (
                <div className="rounded-[10px] border border-dashed border-border bg-surface-muted p-6 text-center text-sm text-text-muted">
                  Loading recommendations...
                </div>
              ) : (
                <RecommendationsList
                  items={recommendations}
                  onDelete={async (id) => {
                    try {
                      await repository.delete(id);
                      await loadRecommendations();
                      toast.success("Recommendation deleted");
                    } catch {
                      toast.error("Failed to delete recommendation");
                    }
                  }}
                />
              )}
              {listError ? (
                <div className="rounded-[10px] border border-warning-border bg-warning-soft p-3 text-xs text-warning">
                  Recommendations are unavailable right now.
                </div>
              ) : null}
            </div>
          </>
        )}

        {activeTab !== "incoming" && (
          <div className="flex min-h-48 items-center justify-center rounded-[10px] border border-dashed border-border bg-surface-muted/40 p-8 text-center">
            <div className="max-w-md space-y-1">
              <p className="font-medium text-text">
                {activeTab === "matches"
                  ? "Your demo matches are ready"
                  : activeTab === "outgoing"
                    ? "No outgoing recommendations yet"
                    : "Discover creators for your audience"}
              </p>
              <p className="text-sm text-text-muted">
                {activeTab === "matches"
                  ? "Use Incoming to review the seeded performance report, or Discover to add a creator."
                  : activeTab === "outgoing"
                    ? "Recommendations you choose to share will appear here."
                    : "Add a recommendation by URL to mimic choosing a creator from the network."}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
