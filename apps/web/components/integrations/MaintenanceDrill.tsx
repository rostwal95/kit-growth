"use client";

import { useEffect, useRef, useState } from "react";
import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import manifest from "@/lib/demo/maintenance/kitRateLimitFixtures.json";
import evidence from "@/lib/demo/maintenance/kitRateLimitRecordedRun.json";
import {
  MAX_REVIEW_DURATION_MS,
  type IntegrationHealthWorkflow,
  type RepairFixtureId,
} from "@/lib/welcomeSequenceHealth";

type Review = {
  receiptId: string;
  startedAt: number;
  fixtureId: RepairFixtureId;
};
type Decision = {
  status: "approved" | "declined";
  seconds: number;
};

const seconds = new Intl.NumberFormat("en", {
  maximumFractionDigits: 2,
  style: "unit",
  unit: "second",
  unitDisplay: "short",
});
const repairSeconds =
  (Date.parse(evidence.repair_finished_at) -
    Date.parse(evidence.repair_started_at)) /
  1_000;
const baselineFailures = evidence.baseline.results.filter(
  (result) => !result.passed,
).length;
const candidatePasses = evidence.candidate.results.filter(
  (result) => result.passed,
).length;

export default function MaintenanceDrill({
  workflow = "welcome-sequence-health",
  targetReceiptId,
  waiting = false,
  outcomeId,
  onRecover,
}: {
  workflow?: IntegrationHealthWorkflow;
  targetReceiptId: string | null;
  waiting?: boolean;
  outcomeId?: string;
  onRecover: (
    receiptId: string,
    evidenceDigest: string,
    fixtureId: RepairFixtureId,
    reviewDurationMs?: number,
  ) => Promise<void>;
}) {
  const isPurchase = workflow === "purchase-to-tag-health";
  const [review, setReview] = useState<Review | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const decisionHeading = useRef<HTMLHeadingElement>(null);
  const reviewOpen = Boolean(review);

  useEffect(() => {
    if (reviewOpen) reviewHeading.current?.focus();
    else if (decision?.status === "approved") decisionHeading.current?.focus();
    else if (decision) trigger.current?.focus();
  }, [reviewOpen, decision]);

  function openReview() {
    if (!targetReceiptId) return;
    setError(null);
    setDecision(null);
    setReview({
      receiptId: targetReceiptId,
      startedAt: performance.now(),
      fixtureId: isPurchase ? "tag-handoff" : "welcome-recovery",
    });
  }

  async function finishReview(status: Decision["status"]) {
    if (!review || submitting) return;
    const reviewDurationMs = Math.round(performance.now() - review.startedAt);

    if (status === "approved") {
      setSubmitting(true);
      setError(null);
      try {
        await onRecover(
          review.receiptId,
          evidence.evidence_digest,
          review.fixtureId,
          reviewDurationMs <= MAX_REVIEW_DURATION_MS
            ? reviewDurationMs
            : undefined,
        );
      } catch (problem) {
        setError(
          problem instanceof Error
            ? problem.message
            : "Could not request replay.",
        );
        return;
      } finally {
        setSubmitting(false);
      }
    }

    setDecision({ status, seconds: reviewDurationMs / 1_000 });
    setReview(null);
  }

  const targetChanged = review && targetReceiptId !== review.receiptId;

  return (
    <section
      id="maintenance-drill"
      aria-labelledby="maintenance-drill-title"
      className="min-w-0 scroll-mt-20 rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="mb-2 flex items-center gap-2">
        <Activity className="size-5 text-primary" aria-hidden="true" />
        <h3 id="maintenance-drill-title" className="text-lg font-semibold">
          Agent repair rehearsal
        </h3>
      </div>
      <p className="max-w-2xl text-sm text-text-muted">
        A local coding agent diagnosed the rate limit. The recorded evaluation
        ran the same timed HTTP fixtures against the baseline and the candidate.
      </p>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-lg border border-border p-3">
          <dt className="text-text-muted">Baseline</dt>
          <dd className="mt-1 font-semibold">
            {baselineFailures} cases failed
          </dd>
        </div>
        <div className="rounded-lg border border-border p-3">
          <dt className="text-text-muted">Candidate</dt>
          <dd className="mt-1 font-semibold">{candidatePasses} cases passed</dd>
        </div>
        <div className="rounded-lg border border-border p-3">
          <dt className="text-text-muted">Recorded repair time</dt>
          <dd className="mt-1 font-semibold">
            {seconds.format(repairSeconds)}
          </dd>
        </div>
      </dl>
      <p className="mt-3 break-words text-xs text-text-muted">
        Baseline commit {evidence.contract.baseline_revision.slice(0, 12)} ·
        Evidence digest {evidence.evidence_digest.slice(0, 12)} ·{" "}
        {evidence.candidate.runtime}
      </p>

      {targetReceiptId ? (
        <Button
          ref={trigger}
          type="button"
          className="mt-4"
          aria-expanded={Boolean(review)}
          aria-controls={review ? "maintenance-review" : undefined}
          onClick={openReview}
          disabled={Boolean(review)}
        >
          {isPurchase
            ? "Review repair for this purchase"
            : "Review repair for this signup"}
        </Button>
      ) : waiting ? (
        <p role="status" className="mt-4 text-sm text-text-muted">
          Waiting for the delivery result…
        </p>
      ) : !outcomeId && !decision ? (
        <p className="mt-4 text-sm text-text-muted">
          {isPurchase
            ? "Run a test purchase with a missing buyer tag to enable repair review."
            : "Run a sample signup with a missing enrollment to enable repair review."}
        </p>
      ) : null}

      {review && (
        <section
          id="maintenance-review"
          aria-labelledby="maintenance-review-title"
          className="mt-4 min-w-0 rounded-lg border border-border bg-surface-muted p-4"
        >
          <h4
            id="maintenance-review-title"
            ref={reviewHeading}
            tabIndex={-1}
            className="scroll-mt-20 font-semibold"
          >
            Proposed patch
          </h4>
          <p className="mt-2 text-sm text-text-muted">{evidence.diagnosis}</p>
          <p className="mt-2 text-sm">
            The patch waits 60 seconds when Kit omits Retry-After and increases
            the wait if throttling persists.
          </p>
          <p className="mt-2 text-sm text-text-muted">
            {isPurchase
              ? "Approval runs the tag-to-automation fixture for the original purchase. The simulated Kit response confirms the selected buyer tag."
              : "Approval runs an enrollment lookup for the original signup using the selected Kit response fixture and a simulated clock. A successful lookup records the missing enrollment."}
          </p>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer rounded-sm py-1 font-medium focus-visible:outline-2 focus-visible:outline-ring">
              View source diff
            </summary>
            <pre
              role="region"
              tabIndex={0}
              aria-label="Proposed Rails source change"
              className="mt-2 max-h-56 overflow-auto rounded-md border border-border bg-surface p-3 text-xs focus-visible:outline-2 focus-visible:outline-ring"
            >
              {evidence.proposed_patch}
            </pre>
          </details>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer rounded-sm py-1 font-medium focus-visible:outline-2 focus-visible:outline-ring">
              Independent evaluation evidence
            </summary>
            <ul className="mt-2 space-y-2">
              {evidence.candidate.results.map((result) => {
                const fixture = manifest.fixtures.find(
                  (item) => item.id === result.id,
                )!;
                return (
                  <li key={result.id}>
                    <strong>{fixture.workflow}</strong> · v{fixture.version} ·{" "}
                    {fixture.name} · HTTP {result.actual.status},{" "}
                    {result.actual.attempts} attempts, planned waits{" "}
                    {result.actual.retry_delays_seconds
                      .map((delay) => `${delay} s`)
                      .join(", ")}{" "}
                    · {result.passed ? "Passed" : "Failed"}
                    <span className="block break-words text-xs text-text-muted">
                      Fixture SHA-256 {result.sha256}
                    </span>
                  </li>
                );
              })}
            </ul>
          </details>
          {targetChanged && !submitting && (
            <p className="mt-3 text-sm text-text-muted">
              The monitored delivery changed. Close this review before reviewing
              the current delivery.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 text-sm">
              {error}
            </p>
          )}
          {isPurchase ? (
            <p className="mt-4 text-sm text-text-muted">
              The tag handoff fixture returns HTTP 200 after two rate limits and
              180 simulated seconds.
            </p>
          ) : (
            <label className="mt-4 grid max-w-sm gap-2 text-sm font-medium">
              Rate-limit scenario
              <select
                value={review.fixtureId}
                disabled={submitting}
                onChange={(event) => {
                  const fixtureId = event.target.value;
                  if (
                    fixtureId === "welcome-recovery" ||
                    fixtureId === "welcome-exhausted"
                  )
                    setReview({ ...review, fixtureId });
                }}
                className="min-w-0 rounded-lg border border-border bg-surface px-3 py-2 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <option value="welcome-recovery">
                  Recovery after rate limit
                </option>
                <option value="welcome-exhausted">Persistent rate limit</option>
              </select>
            </label>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              className="w-full sm:w-auto"
              disabled={submitting || Boolean(targetChanged)}
              onClick={() => void finishReview("approved")}
            >
              {submitting
                ? "Requesting replay…"
                : "Approve and replay delivery"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => {
                if (targetChanged) {
                  setReview(null);
                  window.requestAnimationFrame(() => trigger.current?.focus());
                } else {
                  void finishReview("declined");
                }
              }}
            >
              {targetChanged ? "Close review" : "Decline patch"}
            </Button>
          </div>
        </section>
      )}

      {decision && (
        <div className="mt-4 border-t border-border pt-3">
          <h4
            ref={decisionHeading}
            tabIndex={-1}
            className="scroll-mt-20 font-semibold"
          >
            {decision.status === "approved"
              ? "Review approved"
              : "Patch declined"}
          </h4>
          <p role="status" className="mt-1 text-sm text-text-muted">
            Your review took {seconds.format(decision.seconds)}.
            {decision.status === "approved" &&
              (waiting
                ? " The approved replay is queued."
                : " Delivery history holds the original delivery and replay.")}
          </p>
          {decision.status === "approved" && outcomeId && !waiting && (
            <a
              href={`#${outcomeId}`}
              className="mt-2 inline-block text-sm font-medium text-primary underline underline-offset-2"
            >
              View replay result
            </a>
          )}
        </div>
      )}
    </section>
  );
}
