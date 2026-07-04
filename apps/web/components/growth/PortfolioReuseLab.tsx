"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  RefreshCcw,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PortfolioSimulationResult } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

const createIdempotencyKey = (operation: string) => {
  const uuid = globalThis.crypto?.randomUUID?.() || `${Date.now()}`;
  return `portfolio-${operation}-${uuid}`;
};

export default function PortfolioReuseLab() {
  const [retention, setRetention] = useState<PortfolioSimulationResult | null>(
    null,
  );
  const [billing, setBilling] = useState<PortfolioSimulationResult | null>(
    null,
  );
  const [billingStep, setBillingStep] = useState<"preview" | "upgrade">(
    "preview",
  );
  const [busy, setBusy] = useState<"retention" | "billing" | null>(null);

  const runRetention = async () => {
    setBusy("retention");
    try {
      setRetention(
        await createBrowserAppServices().portfolio.simulateRetention(),
      );
    } finally {
      setBusy(null);
    }
  };

  const runBilling = async () => {
    setBusy("billing");
    try {
      const result = await createBrowserAppServices().portfolio.simulateBilling(
        billingStep,
        "creator-pro",
        createIdempotencyKey(billingStep),
      );
      setBilling(result);
      if (billingStep === "preview") setBillingStep("upgrade");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="reuse-lab-heading">
      <div className="mb-4">
        <p className="text-xs font-semibold text-primary">
          Local simulation controls
        </p>
        <h2
          id="reuse-lab-heading"
          className="mt-1 font-[var(--font-display)] text-xl font-bold tracking-[-0.025em]"
        >
          One kernel, three growth motions
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-text-muted">
          Activation, retention, and monetization all reuse versioned events,
          idempotent actions, transparent readouts, and credential-free
          adapters.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-brand/30 bg-brand-soft text-primary">
              <RefreshCcw className="h-5 w-5" aria-hidden="true" />
            </div>
            <Badge variant="outline">14-day window</Badge>
          </div>
          <h3 className="mt-5 text-lg font-bold">Retention nudge</h3>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            Simulate an at-risk creator returning to a meaningful publishing
            action.
          </p>
          <Button
            className="mt-5 gap-2"
            disabled={busy !== null}
            onClick={() => void runRetention()}
          >
            {busy === "retention" ? "Simulating…" : "Simulate reactivation"}
            <ArrowRight className="h-4 w-4" />
          </Button>
          {retention ? <SimulationTrace result={retention} /> : null}
        </Card>

        <Card className="p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-success-border bg-success-soft text-success">
              <CreditCard className="h-5 w-5" aria-hidden="true" />
            </div>
            <Badge
              variant="outline"
              className="border-success-border bg-success-soft text-success"
            >
              No charge
            </Badge>
          </div>
          <h3 className="mt-5 text-lg font-bold">Monetization simulation</h3>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            Walk from plan preview to an idempotent fake upgrade without a
            billing provider.
          </p>
          <Button
            className="mt-5 gap-2"
            disabled={busy !== null}
            onClick={() => void runBilling()}
          >
            {busy === "billing"
              ? "Simulating…"
              : billingStep === "preview"
                ? "Preview Creator Pro"
                : "Simulate upgrade"}
            <ArrowRight className="h-4 w-4" />
          </Button>
          {billing ? <SimulationTrace result={billing} /> : null}
        </Card>
      </div>
    </section>
  );
}

function SimulationTrace({ result }: { result: PortfolioSimulationResult }) {
  return (
    <div
      role="status"
      className="mt-5 rounded-lg border border-border bg-surface-muted/50 p-4"
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
        {result.status.replaceAll("_", " ")}
      </div>
      <ol className="mt-3 space-y-2 font-mono text-[11px] text-text-muted">
        {result.event_names.map((eventName) => (
          <li key={eventName}>{eventName}</li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        {result.readout_status ? (
          <Badge variant="secondary">
            {result.readout_status.replaceAll("_", " ")}
          </Badge>
        ) : null}
        <Badge variant="outline" className="gap-1">
          <ShieldCheck className="h-3 w-3" /> external_requests: false
        </Badge>
      </div>
    </div>
  );
}
