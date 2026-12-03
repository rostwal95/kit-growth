"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Circle,
  FlaskConical,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type {
  ActivationExperience,
  DashboardData,
  GrowthReadout,
} from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

type ChecklistStep = {
  label: string;
  detail: string;
  complete: boolean;
  href: string;
};

export default function ActivationChecklist({
  dashboard,
}: {
  dashboard: DashboardData;
}) {
  const [experience, setExperience] = useState<ActivationExperience | null>(
    null,
  );
  const [readout, setReadout] = useState<GrowthReadout | null>(null);

  useEffect(() => {
    let mounted = true;
    const repository = createBrowserAppServices().activationExperiment;

    void repository
      .assign()
      .then((assigned) => {
        if (mounted) setExperience(assigned);
      })
      .catch(() => {
        // Experiment infrastructure must never block the baseline dashboard.
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const assignmentId = experience?.active
      ? experience.assignment?.id
      : undefined;
    if (!assignmentId) return;
    const repository = createBrowserAppServices().activationExperiment;
    let active = true;
    // This effect follows the commit of the assigned treatment or baseline.
    const frame = window.requestAnimationFrame(() => {
      void repository
        .recordExposure(assignmentId)
        .then(async (result) => {
          if (!active || !result.active || !experience?.should_render_treatment)
            return;
          const value = await repository.getReadout();
          if (active) setReadout(value);
        })
        .catch(() => {
          /* The baseline dashboard remains available. */
        });
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
    };
  }, [experience]);

  const steps = useMemo<ChecklistStep[]>(() => {
    const hasCapture =
      dashboard.activation?.capture_created ?? dashboard.top_content.length > 0;
    const hasPublishedCapture =
      dashboard.activation?.capture_published ??
      dashboard.top_content.some((item) => item.status === "published");
    return [
      {
        label: "Shape your creator profile",
        detail: "Add a recognizable name so every signup feels intentional.",
        complete: Boolean(dashboard.workspace.profile_name),
        href: "/grow/profile",
      },
      {
        label: "Create your first capture",
        detail: "Start with a focused form or landing page.",
        complete: hasCapture,
        href: "/grow/new",
      },
      {
        label: "Publish and start learning",
        detail: "Put the capture live and measure the first 24 hours.",
        complete: hasPublishedCapture,
        href: "/grow/forms",
      },
    ];
  }, [dashboard]);

  if (!experience?.should_render_treatment || !experience.assignment) {
    return experience?.reason === "eligibility_event_missing" ? (
      <p className="text-sm text-text-muted">
        The workspace has limited activation history. A first-publish readout is
        unavailable.
      </p>
    ) : null;
  }

  const completedCount = steps.filter((step) => step.complete).length;
  const progress = Math.round((completedCount / steps.length) * 100);
  const allComplete = completedCount === steps.length;

  return (
    <Card
      data-testid="activation-checklist"
      className="relative overflow-hidden border-sky-200 bg-[linear-gradient(135deg,#f8fcff_0%,#ffffff_52%,#f4f0ff_100%)] shadow-[0_18px_50px_rgba(56,116,180,0.12)]"
    >
      <div
        className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-sky-200/40 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative grid gap-8 p-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)] lg:p-8">
        <div className="flex flex-col justify-between gap-8">
          <div>
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <Badge className="gap-1.5 bg-sky-950 px-3 py-1 text-white">
                <Sparkles className="h-3.5 w-3.5" /> Guided setup
              </Badge>
              <Badge variant="outline" className="border-sky-200 bg-white/70">
                {completedCount} of {steps.length} complete
              </Badge>
            </div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-sky-800">
              Your first growth loop
            </p>
            <h2 className="max-w-2xl font-serif text-3xl leading-tight tracking-[-0.025em] text-slate-950 sm:text-4xl">
              Turn a good idea into a measurable audience moment.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
              Three focused steps get a capture live. We&apos;ll keep the signal
              visible while you build, then measure publication within 24 hours.
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Activation progress</span>
              <span>{progress}%</span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
              aria-label="Activation progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div
                className="h-full rounded-full bg-[linear-gradient(90deg,#0284c7,#7c3aed)] transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${progress}%` }}
              />
            </div>
            <Button className="mt-5 gap-2 rounded-full px-5" asChild>
              <Link
                href={
                  steps.find((step) => !step.complete)?.href ??
                  "/dashboard/insights"
                }
              >
                {allComplete ? "View growth evidence" : "Continue setup"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-white/80 bg-white/80 p-3 shadow-sm backdrop-blur-sm">
          <ol className="space-y-1">
            {steps.map((step, index) => (
              <li
                key={step.label}
                className="flex gap-3 rounded-xl p-3 transition-colors hover:bg-slate-50"
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                    step.complete
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {step.complete ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    <span className="sr-only">Step {index + 1}: </span>
                    {step.label}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          {dashboard.activation?.history_available === false && (
            <p className="p-3 text-xs text-slate-600">
              Some historical milestones lack measurement events.
            </p>
          )}
          {readout ? (
            <div className="mt-3 rounded-xl border border-violet-100 bg-violet-50/70 p-3 text-xs text-violet-950">
              <div className="flex items-center gap-2 font-semibold">
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                Early readout: {readout.status.replaceAll("_", " ")}
              </div>
              <p className="mt-1 leading-5 text-violet-800">
                Primary metric: first capture published within{" "}
                {readout.results.attribution_window_hours} hours.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
