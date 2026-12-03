"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isDemoRuntime } from "@/lib/runtime";
import { createIntegrationHealthRepository } from "@/lib/services/integrationHealth";
import {
  integrationHealthApps,
  type IntegrationHealthWorkflow,
  type WelcomeSequenceHealth,
} from "@/lib/welcomeSequenceHealth";

type App = (typeof integrationHealthApps)[number];
type Reading = { snapshot?: WelcomeSequenceHealth; refreshFailed: boolean };
const percentage = new Intl.NumberFormat("en", {
  style: "percent",
  maximumFractionDigits: 1,
});
const quantity = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const clock = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "medium",
});
const connectionLabels = {
  connected: "Connected",
  paused: "Paused",
  expired: "Connection expired",
  disconnected: "Disconnected",
};

function duration(milliseconds: number | null) {
  if (milliseconds === null) return "—";
  if (milliseconds < 1_000) return `${milliseconds} ms`;
  if (milliseconds < 60_000)
    return `${quantity.format(milliseconds / 1_000)} s`;
  return `${quantity.format(milliseconds / 60_000)} min`;
}

function countLabel(count: number, noun: string) {
  return `${quantity.format(count)} ${noun}${count === 1 ? "" : "s"}`;
}

function Metric({
  label,
  testId,
  children,
  evidence,
}: {
  label: string;
  testId: string;
  children: ReactNode;
  evidence: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-surface-muted/40 p-3 sm:p-4">
      <dt className="text-xs font-medium text-text-muted">{label}</dt>
      <dd
        data-testid={testId}
        className="mt-1 text-lg font-semibold tabular-nums sm:text-xl"
      >
        {children}
      </dd>
      <dd className="mt-1 text-xs text-text-muted">{evidence}</dd>
    </div>
  );
}

function OperationsCard({
  app,
  reading,
  demoMode,
}: {
  app: App;
  reading?: Reading;
  demoMode: boolean;
}) {
  const snapshot = reading?.snapshot;
  const operations = snapshot?.operations;
  const completed = operations
    ? operations.processed_attempt_count + operations.failed_attempt_count
    : 0;
  const alert = operations?.latest_alert;
  const open = (operations?.open_alert_count ?? 0) > 0;

  return (
    <Card
      className="min-w-0 space-y-4 p-4 sm:p-5"
      data-testid={`operations-${app.id}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold tracking-tight">{app.title}</h3>
        {snapshot && (
          <Badge variant="outline">{connectionLabels[snapshot.status]}</Badge>
        )}
      </div>
      {reading?.refreshFailed && (
        <p role="status" className="text-sm text-text-muted">
          {snapshot
            ? "Refresh failed. Showing the last successful snapshot."
            : "Could not load operations. The dashboard will retry."}
        </p>
      )}
      {!reading && (
        <p role="status" className="text-sm text-text-muted">
          Loading operations…
        </p>
      )}
      {snapshot && !operations && (
        <p className="text-sm text-text-muted">
          Operations data is unavailable from this runtime.
        </p>
      )}
      {operations && (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:gap-3">
            <Metric
              label="Delivery success"
              testId="delivery-success"
              evidence={
                completed
                  ? `${operations.processed_attempt_count} of ${completed} attempts processed`
                  : "Awaiting completed attempts"
              }
            >
              {completed
                ? percentage.format(
                    operations.processed_attempt_count / completed,
                  )
                : "—"}
            </Metric>
            <Metric
              label="p95 queue age"
              testId="queue-p95"
              evidence={
                demoMode
                  ? "Fixtures run in this browser"
                  : countLabel(
                      operations.queue_sample_count,
                      "measured attempt",
                    )
              }
            >
              {demoMode ? "No worker queue" : duration(operations.queue_p95_ms)}
            </Metric>
            <Metric
              label="Recovery time"
              testId="recovery-time"
              evidence={`Median · ${countLabel(operations.recovery_count, "cleared handoff")}`}
            >
              {duration(operations.median_recovery_ms)}
            </Metric>
            <Metric
              label="Human review time"
              testId="review-time"
              evidence={`Median · ${countLabel(operations.review_count, "timed approval")}`}
            >
              {duration(operations.median_review_ms)}
            </Metric>
          </dl>
          <div
            aria-live="polite"
            data-testid="handoff-alert"
            className="rounded-lg border border-border p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">
                {open
                  ? countLabel(operations.open_alert_count, "missed handoff")
                  : alert
                    ? "Sample handoff recovered"
                    : "No sample handoff alerts"}
              </p>
              {alert && (
                <Badge
                  variant="outline"
                  className={
                    open
                      ? "border-warning-border bg-warning-soft text-warning"
                      : "border-success-border bg-success-soft text-success"
                  }
                >
                  {open ? "Open" : "Cleared"}
                </Badge>
              )}
            </div>
            {alert && (
              <p className="mt-1 text-xs text-text-muted">
                {alert.recovered_at ? "Recovered " : "Opened "}
                <time dateTime={alert.recovered_at ?? alert.opened_at}>
                  {clock.format(
                    new Date(alert.recovered_at ?? alert.opened_at),
                  )}
                </time>
              </p>
            )}
          </div>
        </>
      )}
      <Button asChild variant="outline" size="sm">
        <Link
          href={`/automations/integrations?app=${app.id}`}
          prefetch={false}
          aria-label={`Open workflow for ${app.title}`}
        >
          Open workflow
        </Link>
      </Button>
    </Card>
  );
}

export default function AppsOperations() {
  const [apps] = useState(() =>
    integrationHealthApps.map((app) => ({
      ...app,
      repository: createIntegrationHealthRepository(app.id),
    })),
  );
  const [readings, setReadings] = useState<
    Partial<Record<IntegrationHealthWorkflow, Reading>>
  >({});
  const demoMode = isDemoRuntime();

  useEffect(() => {
    let disposed = false;
    let refreshing = false;

    async function refresh() {
      if (disposed || refreshing || document.visibilityState === "hidden")
        return;

      refreshing = true;
      await Promise.all(
        apps.map(async ({ id, repository }) => {
          try {
            const snapshot = await repository.get(undefined, true);
            if (!disposed) {
              setReadings((previous) => ({
                ...previous,
                [id]: { snapshot, refreshFailed: false },
              }));
            }
          } catch {
            if (!disposed) {
              setReadings((previous) => ({
                ...previous,
                [id]: { ...previous[id], refreshFailed: true },
              }));
            }
          }
        }),
      );
      refreshing = false;
    }

    void refresh();
    const timer = window.setInterval(refresh, 5_000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("kit-demo-reset", refresh);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("kit-demo-reset", refresh);
    };
  }, [apps]);

  return (
    <section
      aria-labelledby="apps-operations-title"
      className="scroll-mt-20 space-y-4"
    >
      <div>
        <h2
          id="apps-operations-title"
          className="text-2xl font-semibold tracking-tight"
        >
          Apps operations
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-text-muted">
          Delivery success measures whether a simulated attempt was processed.
          Handoff alerts track whether the expected enrollment or tag arrived.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {apps.map((app) => (
          <OperationsCard
            key={app.id}
            app={app}
            reading={readings[app.id]}
            demoMode={demoMode}
          />
        ))}
      </div>
    </section>
  );
}
