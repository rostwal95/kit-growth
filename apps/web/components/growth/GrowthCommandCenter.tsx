"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  DatabaseZap,
  FlaskConical,
  Gauge,
  Target,
  Timer,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  GrowthCommandCenterData,
  GrowthRange,
  GrowthScenarioKey,
} from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import PortfolioReuseLab from "@/components/growth/PortfolioReuseLab";

type ForcedState = "empty" | "permission" | "loading" | "error" | "stale";

const scenarioOptions: Array<{ value: GrowthScenarioKey; label: string }> = [
  { value: "new_creator", label: "New creator" },
  { value: "growing_creator", label: "Growing creator" },
  { value: "at_risk_creator", label: "At-risk creator" },
];

const rangeOptions: Array<{ value: GrowthRange; label: string }> = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export default function GrowthCommandCenter({
  forcedState,
}: {
  forcedState?: ForcedState;
}) {
  const [scenario, setScenario] = useState<GrowthScenarioKey>();
  const [range, setRange] = useState<GrowthRange>("30d");
  const [report, setReport] = useState<GrowthCommandCenterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [hasSent, setHasSent] = useState<boolean | null>(null);
  const services = useMemo(() => createBrowserAppServices(), []);
  const repository = services.growth;

  useEffect(() => {
    let active = true;
    void services.broadcasts.list().then(
      (broadcasts) => {
        if (active)
          setHasSent(
            broadcasts.some(
              (broadcast) =>
                broadcast.status === "sent" || Boolean(broadcast.sent_at),
            ),
          );
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [services]);

  useEffect(() => {
    let active = true;
    void repository
      .getCommandCenter({ scenario, range })
      .then((result) => {
        if (!active) return;
        setReport(result);
        setFailed(false);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [range, repository, scenario]);

  const updateScenario = (next: GrowthScenarioKey) => {
    setLoading(true);
    setScenario(next);
  };
  const updateRange = (next: GrowthRange) => {
    setLoading(true);
    setRange(next);
  };

  if (forcedState === "permission") {
    return (
      <CommandCenterMessage
        eyebrow="Workspace access required"
        title="You cannot view this growth workspace"
        body="Ask an owner to grant analytics access, then return to the command center."
        tone="warning"
      />
    );
  }
  if (forcedState === "error" || failed) {
    return (
      <CommandCenterMessage
        eyebrow="Data unavailable"
        title="The growth picture could not be assembled"
        body="The baseline product remains available. Retry after the metric repository recovers."
        tone="warning"
      />
    );
  }
  if (forcedState === "empty") {
    return (
      <CommandCenterMessage
        eyebrow="No eligible activity"
        title="There is no growth journey to analyze yet"
        body="Create a profile and publish a first capture to start the traceable funnel."
        tone="neutral"
      />
    );
  }
  if (forcedState === "loading" || loading || !report) {
    return <CommandCenterLoading />;
  }

  const funnelMaximum = report.funnel[0]?.count || 1;
  const topOpportunity = report.opportunities[0];
  const readout = report.current_readout;
  const isStale = forcedState === "stale";
  const action = {
    new_creator: { href: "/grow/new", label: "Set up your first capture" },
    growing_creator: {
      href: "/send/broadcasts/new",
      label:
        hasSent === null
          ? "Draft a broadcast"
          : hasSent
            ? "Draft your next broadcast"
            : "Draft your first broadcast",
    },
    at_risk_creator: {
      href: "/grow/subscribers?view=inactive",
      label: "Review inactive subscribers",
    },
  }[report.meta.scenario];

  return (
    <div
      className="space-y-8 pb-12"
      aria-labelledby="growth-command-center-title"
    >
      <section className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="border-brand/30 bg-brand-soft text-text"
            >
              Growth intelligence
            </Badge>
            {report.meta.illustrative ? (
              <Badge variant="outline" className="text-text-muted">
                Illustrative scenario
              </Badge>
            ) : null}
          </div>
          <h1
            id="growth-command-center-title"
            className="font-[var(--font-display)] text-[32px] font-bold leading-tight tracking-[-0.035em] text-text"
          >
            Growth Command Center
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-muted">
            Find the largest creator drop-off, review the evidence, and choose
            the next action from one decision surface.
          </p>
        </div>
        <div className="grid w-full gap-3 sm:grid-cols-2 lg:w-[520px]">
          <div className="text-xs font-medium text-text-muted">
            Creator scenario
            <Select
              value={scenario ?? report.meta.scenario}
              onValueChange={(value) =>
                updateScenario(value as GrowthScenarioKey)
              }
            >
              <SelectTrigger
                id="creator-scenario"
                aria-label="Creator scenario"
                className="mt-2 h-10 w-full bg-surface"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                {scenarioOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="text-xs font-medium text-text-muted">
            Analysis window
            <Select
              value={range}
              onValueChange={(value) => updateRange(value as GrowthRange)}
            >
              <SelectTrigger
                id="analysis-window"
                aria-label="Analysis window"
                className="mt-2 h-10 w-full bg-surface"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                {rangeOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {isStale ? (
        <div
          role="status"
          className="flex gap-3 rounded-[10px] border border-warning-border bg-warning-soft p-4 text-sm text-text"
        >
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              This view is older than its freshness target.
            </p>
            <p className="mt-1 text-text-muted">
              Use it for orientation, not a launch decision, until ingestion
              catches up.
            </p>
          </div>
        </div>
      ) : null}

      <section aria-labelledby="scenario-heading">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-primary">Scenario</p>
            <h2
              id="scenario-heading"
              className="mt-1 font-[var(--font-display)] text-2xl font-bold tracking-[-0.03em]"
            >
              {report.meta.scenario_label}
            </h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-text-muted">
            {report.meta.description}
          </p>
        </div>
        <div className="grid border-y border-border sm:grid-cols-2 xl:grid-cols-4 sm:[&>*+*]:border-l">
          <OverviewCard
            icon={Target}
            label="Activation"
            value={percent(report.overview.activation_rate)}
            detail="First capture in 24 hours"
          />
          <OverviewCard
            icon={Timer}
            label="Time to value"
            value={`${report.overview.median_time_to_value_hours}h`}
            detail="Median to first publish"
          />
          <OverviewCard
            icon={TrendingUp}
            label="Week 4 retained"
            value={percent(report.overview.week_4_retention_rate)}
            detail="Activated cohort"
          />
          <OverviewCard
            icon={Gauge}
            label="Illustrative revenue"
            value={currency.format(report.overview.monthly_revenue_cents / 100)}
            detail={`Scaled to ${report.meta.range}`}
          />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.65fr)]">
        <Card className="p-6 sm:p-7">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-primary">
                Creator journey
              </p>
              <h2 className="mt-1 font-[var(--font-display)] text-xl font-bold tracking-[-0.025em]">
                Activation funnel
              </h2>
            </div>
            <Badge variant="secondary">
              {integer.format(report.overview.eligible_workspaces)} eligible
            </Badge>
          </div>
          <ol className="space-y-5">
            {report.funnel.map((stage, index) => {
              const width = Math.max(7, (stage.count / funnelMaximum) * 100);
              return (
                <li key={stage.key}>
                  <div className="mb-2 flex items-end justify-between gap-4 text-sm">
                    <div>
                      <span className="font-semibold text-text">
                        {stage.label}
                      </span>
                      {index > 0 ? (
                        <span className="ml-2 text-xs text-text-muted">
                          {percent(stage.rate_from_previous)} from prior
                        </span>
                      ) : null}
                    </div>
                    <span className="font-mono text-xs font-semibold text-text-muted">
                      {integer.format(stage.count)}
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-surface-muted"
                    role="progressbar"
                    aria-label={stage.label}
                    aria-valuemin={0}
                    aria-valuemax={funnelMaximum}
                    aria-valuenow={stage.count}
                  >
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <details className="group mt-2 text-xs text-text-muted">
                    <summary className="cursor-pointer list-none font-medium text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                      Measurement details <span aria-hidden="true">+</span>
                    </summary>
                    <p className="mt-2 leading-5">{stage.definition}</p>
                    <p className="mt-1 font-mono text-[11px]">
                      Events: {stage.source_events.join(", ")}
                    </p>
                    {stage.metric_contract_key ? (
                      <p className="mt-1 font-mono text-[11px]">
                        Contract: {stage.metric_contract_key}
                      </p>
                    ) : null}
                  </details>
                </li>
              );
            })}
          </ol>
        </Card>

        <Card className="border-brand/35 p-6 sm:p-7">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-brand/30 bg-brand-soft text-primary">
            <Target className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-6 text-xs font-semibold text-primary">
            Recommended next action
          </p>
          <h2 className="mt-2 font-[var(--font-display)] text-2xl font-bold leading-tight tracking-[-0.03em] text-text">
            {topOpportunity.title}
          </h2>
          <p className="mt-3 text-sm leading-6 text-text-muted">
            {topOpportunity.rationale}
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <ScoreInput
              label="Reach"
              value={integer.format(topOpportunity.reach)}
            />
            <ScoreInput
              label="Impact"
              value={topOpportunity.expected_impact.toFixed(2)}
            />
            <ScoreInput
              label="Confidence"
              value={percent(topOpportunity.confidence)}
            />
            <ScoreInput
              label="Effort"
              value={topOpportunity.effort.toFixed(1)}
            />
          </div>
          <details className="mt-4 rounded-lg border border-border bg-surface-muted/50 p-4">
            <summary className="cursor-pointer text-xs font-semibold text-text-muted">
              Why this is prioritized
            </summary>
            <p className="mt-3 text-xs text-text-muted">
              reach × impact × confidence ÷ effort
            </p>
            <p className="mt-1 text-lg font-bold text-text">
              Score {topOpportunity.score.toFixed(2)}
            </p>
          </details>
          {topOpportunity.experiment_key ? (
            <p className="mt-4 flex items-center gap-2 text-xs font-semibold text-text-muted">
              Linked experiment{" "}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />{" "}
              {topOpportunity.experiment_key}
            </p>
          ) : (
            <p className="mt-4 text-xs font-semibold text-text-muted">
              No experiment started yet
            </p>
          )}
          <Button asChild className="mt-6 w-full justify-between">
            <Link href={action.href}>
              {action.label}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6 sm:p-7">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand/30 bg-brand-soft text-primary">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-primary">
                Active experiment
              </p>
              <h2 className="mt-1 font-[var(--font-display)] text-xl font-bold tracking-[-0.025em]">
                {report.active_experiment?.name || "No active experiment"}
              </h2>
            </div>
          </div>
          {report.active_experiment ? (
            <>
              <p className="mt-5 text-sm leading-6 text-text-muted">
                {report.active_experiment.hypothesis}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Badge>{report.active_experiment.status}</Badge>
                <Badge variant="outline">
                  Allocation v{report.active_experiment.allocation_version}
                </Badge>
                <Badge variant="outline">
                  Minimum {report.active_experiment.minimum_sample_size}/variant
                </Badge>
              </div>
              <p className="mt-4 font-mono text-xs text-text-muted">
                {report.active_experiment.metric_contract_key}
              </p>
            </>
          ) : null}
        </Card>

        <Card className="p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-primary">
                Current readout
              </p>
              <h2 className="mt-1 font-[var(--font-display)] text-xl font-bold tracking-[-0.025em]">
                Evidence before confidence
              </h2>
            </div>
            {readout ? (
              <Badge variant="secondary">
                {readout.status.replaceAll("_", " ")}
              </Badge>
            ) : null}
          </div>
          {readout ? (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {readout.results.variants.map((variant) => (
                  <div
                    key={variant.id}
                    className="rounded-lg border border-border bg-surface-muted p-4"
                  >
                    <p className="text-xs font-semibold text-text-muted">
                      {variant.key}
                    </p>
                    <p className="mt-2 text-2xl font-bold">
                      {(variant.mature_exposure_count ?? variant.exposure_count) > 0
                        ? percent(variant.conversion_rate)
                        : "—"}
                    </p>
                    <p className="mt-1 text-xs text-text-muted">
                      {variant.conversion_count}/{variant.mature_exposure_count ?? variant.exposure_count}{" "}
                      converted after a full observation window
                    </p>
                    {(variant.pending_exposure_count ?? 0) > 0 ? (
                      <p className="mt-1 text-xs text-text-muted">
                        {variant.pending_exposure_count} awaiting their full window
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
              <details className="mt-4 rounded-lg border border-border bg-surface-muted/50 p-4 text-sm">
                <summary className="cursor-pointer font-semibold text-text">
                  Readout limitations
                </summary>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-5 text-text-muted">
                  {readout.limitations.map((limitation) => (
                    <li key={limitation}>{limitation}</li>
                  ))}
                </ul>
              </details>
            </>
          ) : (
            <p className="mt-5 text-sm text-text-muted">
              No readout has been generated.
            </p>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-border p-6 sm:p-7">
          <p className="text-xs font-semibold text-primary">Cohort health</p>
          <h2 className="mt-1 font-[var(--font-display)] text-xl font-bold tracking-[-0.025em]">
            Activation is not the finish line
          </h2>
          <p className="mt-2 text-sm text-text-muted">
            Week-one and week-four behavior reveal whether early value becomes a
            habit.
          </p>
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-surface-muted text-xs font-semibold text-text-muted">
              <tr>
                <th className="px-7 py-3 font-semibold">Cohort</th>
                <th className="px-5 py-3 font-semibold">Eligible</th>
                <th className="px-5 py-3 font-semibold">Activated</th>
                <th className="px-5 py-3 font-semibold">Activation</th>
                <th className="px-5 py-3 font-semibold">Week 1</th>
                <th className="px-7 py-3 font-semibold">Week 4</th>
              </tr>
            </thead>
            <tbody>
              {report.cohorts.map((cohort) => (
                <tr key={cohort.cohort} className="border-t border-border">
                  <th scope="row" className="px-7 py-4 font-semibold">
                    {cohort.cohort}
                  </th>
                  <td className="px-5 py-4">{cohort.eligible}</td>
                  <td className="px-5 py-4">{cohort.activated}</td>
                  <td className="px-5 py-4">
                    {percent(cohort.activation_rate)}
                  </td>
                  <td className="px-5 py-4">{cohort.week_1_retained}</td>
                  <td className="px-7 py-4">
                    {percent(cohort.week_4_retention_rate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-3 p-4 md:hidden">
          {report.cohorts.map((cohort) => (
            <div
              key={cohort.cohort}
              className="rounded-lg border border-border p-4"
            >
              <p className="font-semibold">{cohort.cohort}</p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-text-muted">Activation</dt>
                  <dd className="mt-1 font-semibold">
                    {percent(cohort.activation_rate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-text-muted">Week 4 retained</dt>
                  <dd className="mt-1 font-semibold">
                    {percent(cohort.week_4_retention_rate)}
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </Card>

      <details className="group rounded-[10px] border border-border bg-surface">
        <summary className="relative z-10 flex cursor-pointer list-none items-center justify-between gap-4 p-5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-brand/25">
          <div>
            <p className="text-sm font-bold">Demo simulation lab</p>
            <p className="mt-1 text-xs text-text-muted">
              Inspect local retention and billing simulations when you need the
              technical proof.
            </p>
          </div>
          <span className="text-xs font-semibold text-primary group-open:hidden">
            Show details
          </span>
          <span className="hidden text-xs font-semibold text-primary group-open:inline">
            Hide details
          </span>
        </summary>
        <div className="border-t border-border p-5 sm:p-6">
          <PortfolioReuseLab />
        </div>
      </details>

      <div
        role="status"
        className={`flex flex-col gap-4 rounded-[10px] border p-5 sm:flex-row sm:items-center sm:justify-between ${
          report.data_quality.ready_for_experiments
            ? "border-success-border bg-success-soft"
            : "border-warning-border bg-warning-soft"
        }`}
      >
        <div className="flex gap-3">
          {report.data_quality.ready_for_experiments ? (
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-success"
              aria-hidden="true"
            />
          ) : (
            <CircleAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-warning"
              aria-hidden="true"
            />
          )}
          <div>
            <p className="font-semibold">
              {report.data_quality.ready_for_experiments
                ? "Measurement gate ready"
                : "Measurement gate not ready"}
            </p>
            <p className="mt-1 text-xs text-text-muted">
              Rollup differences: {report.data_quality.rollups.difference_count}
              . Scenario values remain explicitly illustrative.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <DatabaseZap className="h-4 w-4" aria-hidden="true" />{" "}
          {report.data_quality.status.replaceAll("_", " ")}
        </div>
      </div>
    </div>
  );
}

function OverviewCard({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof Target;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-text-muted">{label}</p>
        <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
      </div>
      <p className="mt-3 font-[var(--font-display)] text-3xl font-bold tracking-[-0.04em]">
        {value}
      </p>
      <p className="mt-2 text-xs text-text-muted">{detail}</p>
    </div>
  );
}

function ScoreInput({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-muted/50 p-3">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-1 font-bold text-text">{value}</p>
    </div>
  );
}

function CommandCenterLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Growth Command Center"
      className="space-y-6"
    >
      <div className="h-40 animate-pulse rounded-[10px] bg-surface-muted motion-reduce:animate-none" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-[10px] bg-surface-muted motion-reduce:animate-none"
          />
        ))}
      </div>
      <span className="sr-only">Loading growth metrics</span>
    </div>
  );
}

function CommandCenterMessage({
  eyebrow,
  title,
  body,
  tone,
}: {
  eyebrow: string;
  title: string;
  body: string;
  tone: "warning" | "neutral";
}) {
  return (
    <Card
      className={`p-10 text-center ${tone === "warning" ? "border-warning-border bg-warning-soft" : ""}`}
    >
      <CircleAlert
        className="mx-auto h-8 w-8 text-warning"
        aria-hidden="true"
      />
      <p className="mt-4 text-xs font-semibold text-text-muted">{eyebrow}</p>
      <h1 className="mt-2 font-[var(--font-display)] text-2xl font-bold tracking-[-0.03em]">
        {title}
      </h1>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-text-muted">
        {body}
      </p>
    </Card>
  );
}
