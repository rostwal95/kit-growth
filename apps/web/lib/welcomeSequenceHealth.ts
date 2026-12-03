import { z } from "zod";

export const DEMO_WELCOME_REVIEWER = "local-demo-operator";

export const integrationHealthApps = [
  { id: "welcome-sequence-health", title: "Welcome Sequence Health" },
  { id: "purchase-to-tag-health", title: "Purchase-to-Tag Health" },
] as const;

export type IntegrationHealthWorkflow =
  (typeof integrationHealthApps)[number]["id"];

export const MAX_REVIEW_DURATION_MS = 86_400_000;

const option = z.object({ id: z.string(), name: z.string() });
const count = z.number().int().nonnegative();
const deliveryStatus = z.enum(["queued", "processed", "failed"]);
const reviewDuration = count.max(MAX_REVIEW_DURATION_MS);
export const integrationOperationsSchema = z.object({
  processed_attempt_count: count,
  failed_attempt_count: count,
  queue_sample_count: count,
  queue_p95_ms: count.nullable(),
  recovery_count: count,
  median_recovery_ms: count.nullable(),
  review_count: count,
  median_review_ms: count.nullable(),
  open_alert_count: count,
  latest_alert: z
    .object({
      receipt_id: z.string(),
      opened_at: z.iso.datetime(),
      recovered_at: z.iso.datetime().nullable(),
    })
    .nullable(),
});
export type IntegrationOperations = z.infer<typeof integrationOperationsSchema>;
const enrollmentTotals = z.object({
  eligible_count: count,
  enrolled_count: count,
});
const repairOutcome = z.object({
  before: enrollmentTotals,
  after: enrollmentTotals,
});
export const welcomeLookupTraceSchema = z.object({
  fixture_id: z.string(),
  result: z.enum(["recovered", "rate_limit_exhausted", "invalid_response"]),
  status: z.number().int().nullable(),
  attempts: count,
  retry_delays_seconds: z.array(z.number().nonnegative()),
  steps: z.array(
    z.object({
      attempt: count,
      elapsed_seconds: z.number().nonnegative(),
      status: z.number().int(),
    }),
  ),
});
export type WelcomeLookupTrace = z.infer<typeof welcomeLookupTraceSchema>;
export type RepairFixtureId =
  "welcome-recovery" | "welcome-exhausted" | "tag-handoff";
const attempt = z.object({
  id: z.string(),
  number: count,
  operation: z.enum(["delivery", "replay"]),
  status: deliveryStatus,
  queued_at: z.string(),
  expires_at: z.string(),
  processed_at: z.string().nullable(),
  error_code: z.string().nullable(),
  event_count: count,
  duplicate_count: count,
  queue_age_ms: z.number().nonnegative().nullable(),
  processing_ms: z.number().nonnegative().nullable(),
});

export const welcomeSequenceHealthSchema = z.object({
  status: z.enum(["disconnected", "connected", "paused", "expired"]),
  connection_id: z.uuid().nullable(),
  next_receipt_cursor: z.uuid().nullable(),
  pending_attempt_id: z.uuid().nullable(),
  operations: integrationOperationsSchema.optional(),
  latest_repair_outcome: repairOutcome
    .extend({
      lookup_trace: welcomeLookupTraceSchema.nullable().optional(),
    })
    .nullable(),
  forms: z.array(option),
  sequences: z.array(option),
  monitor: z
    .object({
      form_id: z.string(),
      sequence_id: z.string(),
      simulation_approved: z.boolean(),
    })
    .nullable(),
  report: z
    .object({
      eligible_count: count,
      enrolled_count: count,
      pending_count: count,
      enrollment_rate: z.number().min(0).max(1).nullable(),
      median_minutes: z.number().nonnegative().nullable(),
      last_event_at: z.string().nullable(),
      as_of: z.string(),
    })
    .nullable(),
  receipts: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(["baseline", "sample_signup", "simulation", "repair"]),
      status: deliveryStatus,
      received_at: z.string(),
      processed_at: z.string().nullable(),
      event_count: count,
      error_code: z.string().nullable(),
      duplicate_count: count.optional(),
      attempt_count: count.optional(),
      queue_age_ms: z.number().nonnegative().nullable().optional(),
      processing_ms: z.number().nonnegative().nullable().optional(),
      fixture_version: z.string().optional(),
      fixture_sha256: z.string().optional(),
      form_id: z.string().optional(),
      sequence_id: z.string().optional(),
      parent_receipt_id: z.string().nullable().optional(),
      evidence_digest: z.string().nullable().optional(),
      repair_fixture_id: z.string().nullable().optional(),
      lookup_trace: welcomeLookupTraceSchema.nullable().optional(),
      reviewed_by_user_id: z.string().nullable().optional(),
      reviewed_at: z.string().nullable().optional(),
      review_duration_ms: reviewDuration.nullable().optional(),
      repairable: z.boolean().optional(),
      repair_outcome: repairOutcome.nullable().optional(),
      attempts: z.array(attempt).optional(),
    }),
  ),
});

export type WelcomeSequenceHealth = z.infer<typeof welcomeSequenceHealthSchema>;

export type WelcomeSequenceCommand =
  | {
      command: "connect" | "pause" | "resume" | "expire" | "disconnect";
      connection_id?: string;
    }
  | {
      command: "configure";
      form_id: string;
      sequence_id: string;
      connection_id?: string;
    }
  | {
      command: "sample_signup";
      connection_id: string;
      request_id: string;
      form_id: string;
      sequence_id: string;
    }
  | {
      command: "approve_simulation";
      connection_id: string;
      request_id: string;
      form_id: string;
      sequence_id: string;
      repair_receipt_id?: string;
      evidence_digest?: string;
      repair_fixture_id?: RepairFixtureId;
      review_duration_ms?: number;
    }
  | {
      command: "replay";
      receipt_id: string;
      request_id: string;
      connection_id?: string;
    };

export interface WelcomeSequenceRepository {
  get(
    receiptCursor?: string,
    includeOperations?: boolean,
  ): Promise<WelcomeSequenceHealth>;
  run(
    command: WelcomeSequenceCommand,
    receiptCursor?: string,
  ): Promise<WelcomeSequenceHealth>;
}
