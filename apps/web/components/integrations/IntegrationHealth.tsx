"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { ArrowRight, ListChecks } from "lucide-react";
import MaintenanceDrill from "@/components/integrations/MaintenanceDrill";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createIntegrationHealthRepository } from "@/lib/services/integrationHealth";
import {
  DEMO_WELCOME_REVIEWER,
  type IntegrationHealthWorkflow,
  type RepairFixtureId,
  type WelcomeSequenceCommand,
  type WelcomeSequenceHealth as Snapshot,
} from "@/lib/welcomeSequenceHealth";

type MonitorReview = NonNullable<Snapshot["monitor"]> & {
  connection_id: string;
};
const newestReceiptPage: string[] = [];

const statusLabels = {
  disconnected: "Disconnected",
  connected: "Connected",
  paused: "Paused",
  expired: "Connection expired",
};
const sharedReceiptLabels = {
  baseline: "Baseline",
  simulation: "Reviewed simulation",
};
const receiptErrors: Record<string, string> = {
  delivery_timed_out: "Delivery timed out. Replay to retry.",
  connection_inactive:
    "The connection was inactive. Resume and replay to retry.",
};
const workflowCopy = {
  "welcome-sequence-health": {
    title: "Welcome Sequence Health",
    description:
      "Check whether form subscribers reach their welcome sequence within 24 hours. This simulation uses a sample account and sends no emails.",
    connection: "sample account",
    source: "Signup form",
    destination: "Welcome sequence",
    reportTitle: "Enrollment within 24 hours",
    metric: "Enrolled",
    metricId: "welcome-enrollment",
    median: "Median time to enroll",
    eligibility:
      "Only opt-ins with a full 24-hour observation window count toward the rate.",
    empty: "Awaiting eligible opt-ins",
    action: "Simulate test signup",
    missing:
      "This sample models a Kit 429 that stopped the enrollment lookup. The signup was recorded without a welcome enrollment.",
    reviewRegion: "Enrollment repair",
    repaired: "Repaired enrollment",
    sample: "Test signup",
    outcomeUnit: "enrolled",
    outcomeId: "welcome-repair-outcome",
    traceId: "welcome-repair-trace",
    lookupResults: {
      recovered: "Enrollment lookup recovered",
      rate_limit_exhausted: "Rate limit persisted. Enrollment was unchanged.",
      invalid_response: "Enrollment lookup returned an invalid response.",
    },
  },
  "purchase-to-tag-health": {
    title: "Purchase-to-Tag Health",
    description:
      "Check whether purchases from a sample checkout have their selected Kit buyer tag confirmed within 24 hours. All orders and tag acknowledgements are synthetic.",
    connection: "sample checkout",
    source: "Checkout product",
    destination: "Buyer tag",
    reportTitle: "Buyer tag coverage within 24 hours",
    metric: "Purchases with tag confirmed",
    metricId: "purchase-tag-coverage",
    median: "Median time to confirm tag",
    eligibility:
      "Only purchases with a full 24-hour observation window count toward the rate.",
    empty: "Awaiting eligible purchases",
    action: "Simulate test purchase",
    missing:
      "This purchase was recorded before Kit confirmed the buyer tag. Review the recorded rate-limit repair to recover the handoff.",
    reviewRegion: "Buyer-tag repair",
    repaired: "Repaired buyer-tag",
    sample: "Test purchase",
    outcomeUnit: "tagged",
    outcomeId: "purchase-repair-outcome",
    traceId: "purchase-repair-trace",
    lookupResults: {
      recovered: "Buyer tag confirmed",
      rate_limit_exhausted:
        "Rate limit persisted. Buyer tag coverage was unchanged.",
      invalid_response: "Kit returned an invalid tag acknowledgement.",
    },
  },
};
function formatLookupTrace(
  trace: NonNullable<Snapshot["receipts"][number]["lookup_trace"]>,
) {
  return trace.steps
    .map(
      ({ status, elapsed_seconds }) => `HTTP ${status} at ${elapsed_seconds} s`,
    )
    .join(" → ");
}
const timestamp = (value: string) => new Date(value).toLocaleString();
const percent = new Intl.NumberFormat("en", {
  style: "percent",
  maximumFractionDigits: 1,
});

export default function IntegrationHealth({
  workflow,
}: {
  workflow: IntegrationHealthWorkflow;
}) {
  const copy = workflowCopy[workflow];
  const isPurchase = workflow === "purchase-to-tag-health";
  const receiptLabels = {
    ...sharedReceiptLabels,
    sample_signup: copy.sample,
    repair: copy.repaired,
  };
  const [repository] = useState(() =>
    createIntegrationHealthRepository(workflow),
  );
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [formId, setFormId] = useState("");
  const [sequenceId, setSequenceId] = useState("");
  const [reviewing, setReviewing] = useState<MonitorReview | null>(null);
  const [receiptCursors, setReceiptCursors] = useState(newestReceiptPage);
  const [selectedReceipt, setSelectedReceipt] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stalledQueue, setStalledQueue] = useState<string | null>(null);
  const operation = useRef(0);
  const commandInFlight = useRef(false);
  const retry = useRef<{ key: string; requestId: string } | null>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const enrollmentHeading = useRef<HTMLHeadingElement>(null);
  const maintenanceRegion = useRef<HTMLDivElement>(null);

  const apply = useCallback((next: Snapshot) => {
    setSnapshot(next);
    setFormId(next.monitor?.form_id ?? next.forms[0]?.id ?? "");
    setSequenceId(next.monitor?.sequence_id ?? next.sequences[0]?.id ?? "");
    setError(null);
  }, []);

  const refresh = useCallback(
    async (cursors = newestReceiptPage) => {
      if (commandInFlight.current) return;
      const generation = ++operation.current;
      try {
        const next = await repository.get(cursors.at(-1));
        if (operation.current === generation) {
          apply(next);
          setReceiptCursors(cursors);
        }
      } catch (problem) {
        if (operation.current === generation) {
          setError(
            problem instanceof Error
              ? problem.message
              : "Could not load the sample connection.",
          );
        }
      }
    },
    [apply, repository],
  );

  useEffect(() => {
    void Promise.resolve().then(() => refresh());
    const reset = () => {
      commandInFlight.current = false;
      setReviewing(null);
      setSelectedReceipt(null);
      setPending(false);
      setStalledQueue(null);
      void refresh();
    };
    window.addEventListener("kit-demo-reset", reset);
    return () => {
      operation.current += 1;
      window.removeEventListener("kit-demo-reset", reset);
    };
  }, [refresh]);

  const queueKey = snapshot?.pending_attempt_id;
  const stalled = Boolean(queueKey && stalledQueue === queueKey);
  const queued = Boolean(queueKey && !stalled);
  useEffect(() => {
    if (!queueKey || stalled || pending) return;
    let active = true;
    let polls = 0;
    let timer: number;
    function schedule() {
      timer = window.setTimeout(
        () => {
          polls += 1;
          void refresh(receiptCursors).finally(() => {
            if (active) schedule();
          });
        },
        polls < 5 ? 900 : 2_000,
      );
    }
    schedule();
    const deadline = window.setTimeout(() => {
      active = false;
      window.clearTimeout(timer);
      setStalledQueue(queueKey);
    }, 50_000);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearTimeout(deadline);
    };
  }, [pending, queueKey, receiptCursors, refresh, stalled]);

  useEffect(() => {
    if (reviewing) reviewHeading.current?.focus();
  }, [reviewing]);

  function requestIdFor(key: string) {
    if (retry.current?.key === key) return retry.current.requestId;
    const requestId = crypto.randomUUID();
    retry.current = { key, requestId };
    return requestId;
  }

  async function run(input: WelcomeSequenceCommand) {
    if (commandInFlight.current) return false;
    commandInFlight.current = true;
    const generation = ++operation.current;
    setPending(true);
    setError(null);
    try {
      const cursors =
        input.command === "replay" ? receiptCursors : newestReceiptPage;
      const scoped =
        input.connection_id || !snapshot?.connection_id
          ? input
          : { ...input, connection_id: snapshot.connection_id };
      const next = await repository.run(scoped, cursors.at(-1));
      if (operation.current !== generation) return false;
      apply(next);
      setReceiptCursors(cursors);
      setSelectedReceipt(null);
      setReviewing(null);
      retry.current = null;
      if (input.command === "approve_simulation" && !input.repair_receipt_id)
        window.requestAnimationFrame(() => enrollmentHeading.current?.focus());
      return true;
    } catch (problem) {
      if (operation.current === generation) {
        setError(
          problem instanceof Error
            ? problem.message
            : "Could not run the sample action.",
        );
      }
      return false;
    } finally {
      if (operation.current === generation) {
        commandInFlight.current = false;
        setPending(false);
      }
    }
  }

  function submitMonitor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run({
      command: "configure",
      form_id: formId,
      sequence_id: sequenceId,
    });
  }

  function runSample(command: "sample_signup" | "approve_simulation") {
    const pair = command === "sample_signup" ? snapshot?.monitor : reviewing;
    const connectionId =
      command === "sample_signup"
        ? snapshot?.connection_id
        : reviewing?.connection_id;
    if (!pair || !connectionId) return;
    void run({
      command,
      connection_id: connectionId,
      request_id: requestIdFor(
        `${command}/${connectionId}/${pair.form_id}/${pair.sequence_id}`,
      ),
      form_id: pair.form_id,
      sequence_id: pair.sequence_id,
    });
  }

  const active = snapshot?.status === "connected";
  const monitor = snapshot?.monitor;
  const report = snapshot?.report;
  const form = snapshot?.forms.find((item) => item.id === reviewing?.form_id);
  const sequence = snapshot?.sequences.find(
    (item) => item.id === reviewing?.sequence_id,
  );
  const blocked = pending || Boolean(queued);
  const repairableReceipts = snapshot?.receipts.filter(
    (receipt) => receipt.repairable,
  );
  const target =
    repairableReceipts?.find((receipt) => receipt.id === selectedReceipt) ??
    repairableReceipts?.[0];
  const recovery = snapshot?.latest_repair_outcome;

  async function recover(
    receiptId: string,
    evidenceDigest: string,
    fixtureId: RepairFixtureId,
    reviewDurationMs?: number,
  ) {
    if (
      !monitor ||
      !snapshot?.connection_id ||
      target?.id !== receiptId ||
      !active
    )
      throw new Error(
        "The sample changed. Review the current delivery before approving.",
      );
    const accepted = await run({
      command: "approve_simulation",
      connection_id: snapshot.connection_id,
      request_id: requestIdFor(
        `repair/${receiptId}/${evidenceDigest}/${fixtureId}`,
      ),
      form_id: monitor.form_id,
      sequence_id: monitor.sequence_id,
      repair_receipt_id: receiptId,
      repair_fixture_id: fixtureId,
      review_duration_ms: reviewDurationMs,
      evidence_digest: evidenceDigest,
    });
    if (!accepted)
      throw new Error(
        "The repair could not be scheduled. Check the delivery and try again.",
      );
  }

  return (
    <Card
      id={workflow}
      role="region"
      aria-labelledby={`${workflow}-title`}
      className="scroll-mt-20 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex size-9 items-center justify-center rounded-lg bg-surface-muted text-primary">
            <ListChecks className="size-5" aria-hidden="true" />
          </div>
          <h2
            id={`${workflow}-title`}
            className="text-2xl font-semibold tracking-tight"
          >
            {copy.title}
          </h2>
          <p className="mt-2 text-sm text-text-muted">{copy.description}</p>
        </div>
        {snapshot && (
          <p
            className="rounded-full bg-surface-muted px-3 py-1 text-sm font-medium"
            role="status"
          >
            {statusLabels[snapshot.status]}
          </p>
        )}
      </div>

      <section
        id="reviewer-walkthrough"
        tabIndex={-1}
        aria-labelledby="reviewer-walkthrough-title"
        className="mt-5 scroll-mt-24 rounded-lg border border-border bg-surface-muted/50 p-4 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <h3 id="reviewer-walkthrough-title" className="font-semibold">
          90-second reviewer walkthrough
        </h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-text-muted sm:grid sm:grid-cols-3 sm:gap-x-8">
          <li>
            Connect the {copy.connection} and start monitoring with the
            defaults.
          </li>
          <li>
            {copy.action}. In a fresh demo, the report drops to 1 of 3{" "}
            {copy.outcomeUnit}.
          </li>
          <li>
            Review the repair, approve replay, and check for 2 of 3{" "}
            {copy.outcomeUnit}.
          </li>
        </ol>
      </section>

      {(error || stalled) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive px-3 py-2 text-sm">
          <p role="alert">
            {error ??
              "The queue did not respond in time. Refresh to check the saved delivery."}
          </p>
          {snapshot && (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => {
                setReviewing(null);
                setStalledQueue(null);
                void refresh();
              }}
            >
              Refresh report
            </Button>
          )}
        </div>
      )}
      {!snapshot &&
        (error ? (
          <Button
            className="mt-4"
            variant="outline"
            onClick={() => void refresh()}
          >
            Retry connection check
          </Button>
        ) : (
          <p className="mt-4 text-sm text-text-muted" role="status">
            Loading sample connection…
          </p>
        ))}
      {(snapshot?.status === "disconnected" ||
        snapshot?.status === "expired") && (
        <Button
          className="mt-5 w-full sm:w-auto"
          disabled={pending}
          onClick={() => void run({ command: "connect" })}
        >
          {snapshot.status === "expired" ? "Reconnect" : "Connect"}{" "}
          {copy.connection}
          <ArrowRight aria-hidden="true" />
        </Button>
      )}

      {(active || snapshot?.status === "paused") && (
        <div className="mt-6 space-y-6">
          {snapshot.status === "paused" && (
            <p className="text-sm text-text-muted">
              The monitor is paused. Resume it to run sample deliveries.
            </p>
          )}
          <form
            onSubmit={submitMonitor}
            className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
          >
            <label className="grid min-w-0 gap-2 text-sm font-medium">
              {copy.source}
              <select
                value={formId}
                onChange={(event) => setFormId(event.target.value)}
                disabled={!active || blocked}
                className="min-w-0 rounded-lg border border-border bg-surface px-3 py-2 focus-visible:outline-2 focus-visible:outline-ring"
              >
                {snapshot.forms.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 gap-2 text-sm font-medium">
              {copy.destination}
              <select
                value={sequenceId}
                onChange={(event) => setSequenceId(event.target.value)}
                disabled={!active || blocked}
                className="min-w-0 rounded-lg border border-border bg-surface px-3 py-2 focus-visible:outline-2 focus-visible:outline-ring"
              >
                {snapshot.sequences.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="submit"
              disabled={
                !active ||
                blocked ||
                Boolean(reviewing) ||
                !formId ||
                !sequenceId ||
                (monitor?.form_id === formId &&
                  monitor.sequence_id === sequenceId)
              }
            >
              {monitor ? "Update monitor" : "Start monitoring"}
            </Button>
          </form>

          {report && (
            <section
              aria-labelledby={`${workflow}-report-title`}
              className="rounded-lg border border-border p-4 sm:p-5"
            >
              <h3
                id={`${workflow}-report-title`}
                className="font-semibold"
                ref={enrollmentHeading}
                tabIndex={-1}
              >
                {copy.reportTitle}
              </h3>
              <dl className="mt-4 grid gap-x-4 gap-y-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-text-muted">{copy.metric}</dt>
                  <dd
                    className="mt-1 text-xl font-semibold"
                    data-testid={copy.metricId}
                  >
                    {report.eligible_count
                      ? `${report.enrolled_count} of ${report.eligible_count} · ${percent.format(report.enrollment_rate ?? 0)}`
                      : copy.empty}
                  </dd>
                </div>
                <div>
                  <dt className="text-text-muted">Within first 24 hours</dt>
                  <dd className="mt-1 text-xl font-semibold">
                    {report.pending_count} pending
                  </dd>
                </div>
                <div>
                  <dt className="text-text-muted">{copy.median}</dt>
                  <dd className="mt-1 text-xl font-semibold">
                    {report.median_minutes === null
                      ? "Unavailable"
                      : `${report.median_minutes} min`}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 text-sm text-text-muted">
                {copy.eligibility}
                {report.last_event_at
                  ? ` Latest sample event ${timestamp(report.last_event_at)}.`
                  : " No sample events are available yet."}
                {` Report as of ${timestamp(report.as_of)}.`}
              </p>
            </section>
          )}

          {monitor && active && (
            <>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={blocked}
                  onClick={() => runSample("sample_signup")}
                >
                  {copy.action}
                </Button>
                {!isPurchase &&
                  !monitor.simulation_approved &&
                  !reviewing &&
                  snapshot.connection_id && (
                    <Button
                      variant="outline"
                      disabled={blocked}
                      ref={reviewButton}
                      onClick={() => {
                        if (snapshot.connection_id)
                          setReviewing({
                            ...monitor,
                            connection_id: snapshot.connection_id,
                          });
                      }}
                    >
                      Change routing for future signups
                    </Button>
                  )}
                {!isPurchase && monitor.simulation_approved && (
                  <p className="self-center text-sm text-text-muted">
                    Simulation approved for future test signups.
                  </p>
                )}
              </div>
              {reviewing && (
                <section
                  aria-labelledby="welcome-review-title"
                  className="rounded-lg border border-border bg-surface-muted p-4"
                >
                  <h3
                    id="welcome-review-title"
                    className="font-semibold"
                    tabIndex={-1}
                    ref={reviewHeading}
                  >
                    Change routing for future signups
                  </h3>
                  <p className="mt-2 text-sm">
                    Enroll future test signups from{" "}
                    <strong>{form?.name}</strong> in{" "}
                    <strong>{sequence?.name}</strong>. Approval runs one fresh
                    test signup and simulates the passage of 24 hours. Prior
                    opt-ins stay as recorded.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      disabled={blocked}
                      onClick={() => runSample("approve_simulation")}
                    >
                      Approve and run test
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setReviewing(null);
                        window.requestAnimationFrame(() =>
                          reviewButton.current?.focus(),
                        );
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </section>
              )}
            </>
          )}

          {active && monitor && (
            <div
              ref={maintenanceRegion}
              role="region"
              aria-label={copy.reviewRegion}
              tabIndex={-1}
              className="space-y-3 rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
            >
              {target && !blocked && (
                <p className="text-sm text-text-muted">
                  {copy.missing} {copy.sample} recorded{" "}
                  {timestamp(target.received_at)}.
                </p>
              )}
              <MaintenanceDrill
                workflow={workflow}
                targetReceiptId={
                  report && !blocked ? (target?.id ?? null) : null
                }
                waiting={pending || Boolean(queueKey)}
                outcomeId={recovery ? copy.outcomeId : undefined}
                onRecover={recover}
              />
            </div>
          )}

          {recovery && (
            <section
              aria-labelledby={copy.outcomeId}
              className="scroll-mt-20 rounded-lg border border-border p-4"
            >
              <h3
                id={copy.outcomeId}
                tabIndex={-1}
                className="scroll-mt-20 font-semibold"
              >
                {recovery.lookup_trace?.result
                  ? copy.lookupResults[recovery.lookup_trace.result]
                  : isPurchase
                    ? copy.lookupResults.recovered
                    : "Enrollment recovered"}
              </h3>
              <p
                data-testid={copy.outcomeId}
                role="status"
                className="mt-2 text-sm"
              >
                Before replay: {recovery.before.enrolled_count} of{" "}
                {recovery.before.eligible_count} {copy.outcomeUnit}. After
                replay: {recovery.after.enrolled_count} of{" "}
                {recovery.after.eligible_count} {copy.outcomeUnit}.
              </p>
              {recovery.lookup_trace && (
                <p
                  data-testid={copy.traceId}
                  className="mt-2 text-sm text-text-muted"
                >
                  {formatLookupTrace(recovery.lookup_trace)} on the simulated
                  clock.
                </p>
              )}
            </section>
          )}

          {snapshot.receipts.length > 0 && (
            <details className="rounded-lg border border-border px-4 py-3">
              <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-2 focus-visible:outline-ring">
                Delivery history
              </summary>
              <ul className="mt-2 divide-y divide-border">
                {snapshot.receipts.map((receipt) => (
                  <li
                    key={receipt.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium">
                        {receipt.lookup_trace?.result === "rate_limit_exhausted"
                          ? "Persistent rate-limit rehearsal"
                          : receiptLabels[receipt.kind]}{" "}
                        · {receipt.status}
                      </p>
                      {receipt.lookup_trace && (
                        <p className="text-text-muted">
                          {formatLookupTrace(receipt.lookup_trace)}
                        </p>
                      )}
                      <p className="text-text-muted">
                        {receipt.event_count} events ·{" "}
                        {timestamp(receipt.received_at)}
                        {receipt.duplicate_count
                          ? ` · ${receipt.duplicate_count} ${receipt.duplicate_count === 1 ? "duplicate" : "duplicates"} skipped`
                          : ""}
                        {receipt.error_code
                          ? ` · ${receiptErrors[receipt.error_code] ?? receipt.error_code}`
                          : ""}
                      </p>
                      {receipt.fixture_version && (
                        <p className="text-text-muted">
                          {receipt.fixture_version}
                          {receipt.evidence_digest
                            ? ` · Reviewed evidence ${receipt.evidence_digest.slice(0, 12)}`
                            : ""}
                        </p>
                      )}
                      {receipt.reviewed_at && receipt.reviewed_by_user_id && (
                        <p className="break-all text-text-muted">
                          Reviewed by{" "}
                          {receipt.reviewed_by_user_id === DEMO_WELCOME_REVIEWER
                            ? "the demo operator"
                            : `workspace user ${receipt.reviewed_by_user_id}`}{" "}
                          · {timestamp(receipt.reviewed_at)}
                        </p>
                      )}
                      {receipt.attempts && receipt.attempts.length > 1 && (
                        <ol
                          className="mt-2 space-y-1 text-text-muted"
                          aria-label={`${receiptLabels[receipt.kind]} delivery attempts`}
                        >
                          {receipt.attempts.map((attempt) => (
                            <li key={attempt.id}>
                              Attempt {attempt.number} · {attempt.operation} ·{" "}
                              {attempt.status}
                              {attempt.error_code
                                ? ` · ${receiptErrors[attempt.error_code] ?? attempt.error_code}`
                                : ""}
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {receipt.repairable && active && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={blocked}
                          onClick={() => {
                            setSelectedReceipt(receipt.id);
                            maintenanceRegion.current?.focus();
                          }}
                        >
                          Select for repair
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!active || blocked}
                        aria-label={
                          receipt.lookup_trace?.result ===
                          "rate_limit_exhausted"
                            ? "Replay persistent rate-limit delivery"
                            : `Replay ${receiptLabels[receipt.kind].toLowerCase()} delivery`
                        }
                        onClick={() =>
                          void run({
                            command: "replay",
                            receipt_id: receipt.id,
                            request_id: requestIdFor(`replay/${receipt.id}`),
                          })
                        }
                      >
                        Replay
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              {(receiptCursors.length > 0 || snapshot.next_receipt_cursor) && (
                <nav
                  className="mt-3 flex flex-wrap items-center gap-2"
                  aria-label="Delivery history pages"
                >
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={blocked || receiptCursors.length === 0}
                    onClick={() => void refresh(receiptCursors.slice(0, -1))}
                  >
                    Newer deliveries
                  </Button>
                  <span
                    className="px-1 text-sm text-text-muted"
                    aria-live="polite"
                  >
                    Page {receiptCursors.length + 1}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={blocked || !snapshot.next_receipt_cursor}
                    onClick={() => {
                      if (snapshot.next_receipt_cursor)
                        void refresh([
                          ...receiptCursors,
                          snapshot.next_receipt_cursor,
                        ]);
                    }}
                  >
                    Older deliveries
                  </Button>
                </nav>
              )}
            </details>
          )}

          <p role="status" className="text-sm text-text-muted">
            {queued
              ? "Processing sample deliveries…"
              : pending
                ? "Updating sample connection…"
                : ""}
          </p>
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => void run({ command: active ? "pause" : "resume" })}
            >
              {active ? "Pause monitor" : "Resume monitor"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => void run({ command: "disconnect" })}
            >
              Disconnect sample account
            </Button>
          </div>
        </div>
      )}
      {snapshot?.status === "expired" && (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          className="mt-2"
          onClick={() => void run({ command: "disconnect" })}
        >
          Disconnect sample account
        </Button>
      )}
    </Card>
  );
}
