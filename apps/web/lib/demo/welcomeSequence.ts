import { z } from "zod";
import lookupManifest from "@/lib/demo/maintenance/kitRateLimitFixtures.json";
import repairEvidence from "@/lib/demo/maintenance/kitRateLimitRecordedRun.json";
import {
  readWelcomeSequenceDemo,
  transactWelcomeSequenceDemo,
  writeWelcomeSequenceDemo,
} from "@/lib/demo/welcomeSequenceStore";
import {
  DEMO_WELCOME_REVIEWER,
  welcomeSequenceHealthSchema,
  type IntegrationHealthWorkflow,
  type IntegrationOperations,
  type RepairFixtureId,
  type WelcomeSequenceCommand,
  type WelcomeSequenceHealth,
  type WelcomeSequenceRepository,
  type WelcomeLookupTrace,
} from "@/lib/welcomeSequenceHealth";

const workflows = {
  "welcome-sequence-health": {
    sources: [
      { id: "101", name: "Sunday Dispatch Signup" },
      { id: "102", name: "Creator growth checklist" },
    ],
    destinations: [
      { id: "201", name: "New reader welcome" },
      { id: "202", name: "Creator growth course" },
    ],
    sourceEventType: "subscriber.subscribed_to_form",
    destinationEventType: "subscriber.added_to_sequence",
    fixtureVersion: "welcome-sequence-v1",
    repairVersion: "welcome-sequence-v2",
    fixtureIds: ["welcome-recovery", "welcome-exhausted"],
    resourceChoice: "form and sequence",
    missingDestination: "test signup with a missing enrollment",
    allowsFutureSimulation: true,
    repairedEventKey: "welcome-enrollment",
    repairDelayMinutes: 10,
  },
  "purchase-to-tag-health": {
    sources: [
      { id: "401", name: "Sunday Dispatch Course" },
      { id: "402", name: "Field Notes Workshop" },
    ],
    destinations: [
      { id: "301", name: "Course buyer" },
      { id: "302", name: "Workshop buyer" },
    ],
    sourceEventType: "purchase.created",
    destinationEventType: "subscriber.tag_added",
    fixtureVersion: "purchase-to-tag-v1",
    repairVersion: "purchase-to-tag-v2",
    fixtureIds: ["tag-handoff"],
    resourceChoice: "product and tag",
    missingDestination: "test purchase with a missing buyer tag",
    allowsFutureSimulation: false,
    repairedEventKey: "purchase-tag",
    repairDelayMinutes: null,
  },
} as const satisfies Record<
  IntegrationHealthWorkflow,
  {
    sources: readonly { id: string; name: string }[];
    destinations: readonly { id: string; name: string }[];
    sourceEventType: string;
    destinationEventType: string;
    fixtureVersion: string;
    repairVersion: string;
    fixtureIds: readonly [RepairFixtureId, ...RepairFixtureId[]];
    resourceChoice: string;
    missingDestination: string;
    allowsFutureSimulation: boolean;
    repairedEventKey: string;
    repairDelayMinutes: number | null;
  }
>;

type Workflow = (typeof workflows)[IntegrationHealthWorkflow];
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const WINDOW = 24 * HOUR;
const ATTEMPT_EXPIRY = 45_000;
const PAGE_SIZE = 20;
const RATE_LIMIT_BASE_DELAY = 60;
const SERVER_ERROR_BASE_DELAY = 0.05;
const receiptSummary = welcomeSequenceHealthSchema.shape.receipts.element;
const attemptSchema = receiptSummary.shape.attempts.unwrap().element.extend({
  request_id: z.string().optional(),
});
const resourceRef = z.object({ id: z.number().int() });
const wireEvent = z
  .object({
    id: z.uuid(),
    created: z.iso.datetime(),
    data: z.object({ subscriber: resourceRef }),
  })
  .and(
    z.discriminatedUnion("type", [
      z.object({
        type: z.literal("subscriber.subscribed_to_form"),
        data: z.object({ form: resourceRef }),
      }),
      z.object({
        type: z.literal("subscriber.added_to_sequence"),
        data: z.object({ sequence: resourceRef }),
      }),
      z.object({
        type: z.literal("purchase.created"),
        data: z.object({ order: resourceRef, product: resourceRef }),
      }),
      z.object({
        type: z.literal("subscriber.tag_added"),
        data: z.object({ order: resourceRef, tag: resourceRef }),
      }),
    ]),
  );
const batchSchema = z.object({
  delivery_id: z.number().int(),
  events: z.array(wireEvent).min(1).max(100),
});
const lookupFixtureSchema = z.object({
  fixture_id: z.string(),
  max_attempts: z.number().int().min(1).max(10),
  expected_subscriber_id: z.number().int().positive().nullable(),
  expected_tag_id: z.number().int().positive().optional(),
  responses: z
    .array(
      z.object({
        status: z.number().int(),
        headers: z.record(z.string(), z.string()),
        body: z.string(),
        available_after_seconds: z.number().int().nonnegative().optional(),
      }),
    )
    .min(1),
});
const lookupBodySchema = z.strictObject({
  subscriber: z.strictObject({ id: z.number().int().positive() }),
  tag: z.strictObject({ id: z.number().int().positive() }).optional(),
});
const receiptSchema = receiptSummary.extend({
  form_id: z.string(),
  sequence_id: z.string(),
  events: z.array(wireEvent),
  fixture_bodies: z.array(z.string()).optional(),
  lookup_fixture: lookupFixtureSchema.optional(),
  attempts: z.array(attemptSchema).optional(),
});
const stateSchema = z.object({
  status: welcomeSequenceHealthSchema.shape.status,
  connection_id: welcomeSequenceHealthSchema.shape.connection_id.optional(),
  monitor: welcomeSequenceHealthSchema.shape.monitor,
  events: z.array(wireEvent.and(z.object({ monitor_pair: z.string() }))),
  receipts: z.array(receiptSchema),
});

type WireEvent = z.infer<typeof wireEvent>;
type FixtureReceipt = z.infer<typeof receiptSchema>;
type LookupFixture = z.infer<typeof lookupFixtureSchema>;
type State = z.infer<typeof stateSchema>;

const iso = (time: number) => new Date(time).toISOString();
const empty = (): State => ({
  status: "disconnected",
  connection_id: null,
  monitor: null,
  events: [],
  receipts: [],
});

function adapterReplay(fixture: LookupFixture): WelcomeLookupTrace {
  const trace: WelcomeLookupTrace = {
    fixture_id: fixture.fixture_id,
    result: "invalid_response",
    status: null,
    attempts: 0,
    retry_delays_seconds: [],
    steps: [],
  };
  const timed = fixture.responses.some(
    (response) => response.available_after_seconds !== undefined,
  );
  const stages = timed ? [...fixture.responses].reverse() : null;
  let elapsed = 0;
  for (let attempt = 1; attempt <= fixture.max_attempts; attempt += 1) {
    const response = stages
      ? stages.find((item) => (item.available_after_seconds ?? 0) <= elapsed)
      : fixture.responses[Math.min(attempt, fixture.responses.length) - 1];
    trace.attempts = attempt;
    if (!response) return trace;
    trace.status = response.status;
    trace.steps.push({
      attempt,
      elapsed_seconds: elapsed,
      status: response.status,
    });

    if (response.status === 429 || response.status >= 500) {
      const rateLimited = response.status === 429;
      trace.status = rateLimited ? 429 : 503;
      if (attempt === fixture.max_attempts) {
        if (rateLimited) trace.result = "rate_limit_exhausted";
        return trace;
      }
      const hint =
        rateLimited &&
        Object.entries(response.headers).find(
          ([header]) => header.toLowerCase() === "retry-after",
        )?.[1];
      const delay = rateLimited
        ? RATE_LIMIT_BASE_DELAY
        : SERVER_ERROR_BASE_DELAY;
      const wait =
        hint && /^\d{1,5}$/.test(hint)
          ? Number(hint)
          : delay * 2 ** (attempt - 1);
      trace.retry_delays_seconds.push(wait);
      elapsed += wait;
      continue;
    }
    if (response.status >= 200 && response.status <= 299) {
      try {
        const body = lookupBodySchema.safeParse(JSON.parse(response.body));
        if (
          response.status === 200 &&
          body.success &&
          body.data.subscriber.id === fixture.expected_subscriber_id &&
          body.data.tag?.id === fixture.expected_tag_id
        ) {
          trace.result = "recovered";
        }
      } catch {
        trace.status = 502;
      }
    }
    return trace;
  }
  return trace;
}

async function lookupFixture(
  workflow: Workflow,
  id: RepairFixtureId,
): Promise<LookupFixture> {
  const fixture = lookupManifest.fixtures.find((item) => item.id === id);
  if (!fixture || !workflow.fixtureIds.some((fixtureId) => fixtureId === id)) {
    throw new Error("Choose a supported repair fixture for this workflow.");
  }
  const verified = repairEvidence.candidate.results.find(
    (item) => item.id === id,
  );
  if (
    !verified?.passed ||
    verified.sha256 !== (await sha256(JSON.stringify(fixture)))
  ) {
    throw new Error("The reviewed repair fixture is unavailable.");
  }
  const expected = lookupBodySchema.safeParse(fixture.expected.body);
  return lookupFixtureSchema.parse({
    fixture_id: id,
    max_attempts: lookupManifest.max_attempts,
    expected_subscriber_id: expected.success
      ? expected.data.subscriber.id
      : null,
    expected_tag_id: expected.success ? expected.data.tag?.id : undefined,
    responses: fixture.responses,
  });
}

function load(workflowKey: IntegrationHealthWorkflow): State {
  try {
    const value = readWelcomeSequenceDemo(workflowKey);
    if (!value) return empty();
    const parsed = stateSchema.safeParse(JSON.parse(value));
    if (!parsed.success) return empty();
    const state = parsed.data;
    if (state.status !== "disconnected" && !state.connection_id) {
      state.connection_id = crypto.randomUUID();
      writeWelcomeSequenceDemo(workflowKey, JSON.stringify(state));
    }
    return state;
  } catch {
    return empty();
  }
}

function subjectId(event: WireEvent) {
  return "order" in event.data ? event.data.order.id : event.data.subscriber.id;
}

function resourceId(event: WireEvent) {
  switch (event.type) {
    case "subscriber.subscribed_to_form":
      return event.data.form.id;
    case "subscriber.added_to_sequence":
      return event.data.sequence.id;
    case "purchase.created":
      return event.data.product.id;
    case "subscriber.tag_added":
      return event.data.tag.id;
  }
}

function reportFor(
  state: State,
  workflow: Workflow,
  now: number,
): WelcomeSequenceHealth["report"] {
  const monitor = state.monitor;
  if (!monitor) return null;

  const firstSourceEvent = new Map<number, number>();
  const destinationEvents = new Map<number, number[]>();
  let lastEvent: number | null = null;
  for (const event of state.events) {
    if (event.monitor_pair !== `${monitor.form_id}/${monitor.sequence_id}`)
      continue;
    const time = Date.parse(event.created);
    if (time > now) continue;
    const subject = subjectId(event);
    if (
      event.type === workflow.sourceEventType &&
      String(resourceId(event)) === monitor.form_id
    ) {
      firstSourceEvent.set(
        subject,
        Math.min(time, firstSourceEvent.get(subject) ?? time),
      );
    } else if (
      event.type === workflow.destinationEventType &&
      String(resourceId(event)) === monitor.sequence_id
    ) {
      const times = destinationEvents.get(subject) ?? [];
      times.push(time);
      destinationEvents.set(subject, times);
    } else continue;
    lastEvent = Math.max(time, lastEvent ?? time);
  }

  let eligible = 0;
  let pending = 0;
  const delays: number[] = [];
  for (const [subject, time] of firstSourceEvent) {
    if (now - time < WINDOW) {
      pending += 1;
      continue;
    }
    eligible += 1;
    const matching = (destinationEvents.get(subject) ?? []).filter(
      (destination) => destination >= time && destination <= time + WINDOW,
    );
    if (matching.length) delays.push((Math.min(...matching) - time) / MINUTE);
  }
  delays.sort((left, right) => left - right);
  const midpoint = Math.floor(delays.length / 2);
  const median = delays.length
    ? (delays[midpoint] + delays[Math.floor((delays.length - 1) / 2)]) / 2
    : null;

  return {
    eligible_count: eligible,
    enrolled_count: delays.length,
    pending_count: pending,
    enrollment_rate: eligible ? delays.length / eligible : null,
    median_minutes: median,
    last_event_at: lastEvent === null ? null : iso(lastEvent),
    as_of: iso(now),
  };
}

function receiptOffset(state: State, cursor?: string) {
  if (!cursor) return 0;
  const index = state.receipts.findIndex((receipt) => receipt.id === cursor);
  if (index < 0)
    throw new Error(
      "Delivery history changed. Return to the newest deliveries.",
    );
  return index + 1;
}

function firstProcessedAt(receipt: FixtureReceipt) {
  const timestamp = receipt.attempts?.find(
    (attempt) => attempt.status === "processed",
  )?.processed_at;
  const time = timestamp ? Date.parse(timestamp) : NaN;
  return Number.isFinite(time) ? time : null;
}

function medianMilliseconds(values: number[]) {
  if (!values.length) return null;

  values.sort((left, right) => left - right);
  const midpoint = Math.floor(values.length / 2);
  return Math.round(
    (values[midpoint] + values[Math.floor((values.length - 1) / 2)]) / 2,
  );
}

function operationsFor(
  state: State,
  workflow: Workflow,
): IntegrationOperations {
  let processed = 0;
  let failed = 0;
  const pairReceipts = state.receipts.filter(
    (receipt) =>
      receipt.form_id === state.monitor?.form_id &&
      receipt.sequence_id === state.monitor.sequence_id,
  );
  for (const receipt of state.receipts) {
    for (const attempt of receipt.attempts ?? []) {
      if (attempt.status === "processed") processed += 1;
      if (attempt.status === "failed") failed += 1;
    }
  }

  const reviewTimes: number[] = [];
  const recoveries = new Map<string, number>();
  for (const receipt of pairReceipts) {
    if (receipt.kind !== "repair" || !receipt.parent_receipt_id) continue;

    const approved = Boolean(
      receipt.reviewed_at && receipt.reviewed_by_user_id,
    );
    if (approved && receipt.review_duration_ms != null)
      reviewTimes.push(receipt.review_duration_ms);
    if (
      !recoveredRepair(receipt) ||
      (receipt.lookup_trace &&
        (!approved || receipt.lookup_trace.status !== 200))
    )
      continue;

    const closedAt = firstProcessedAt(receipt);
    if (closedAt === null) continue;
    const parent = receipt.parent_receipt_id;
    recoveries.set(
      parent,
      Math.min(closedAt, recoveries.get(parent) ?? closedAt),
    );
  }

  const recoveryTimes: number[] = [];
  type Alert = NonNullable<IntegrationOperations["latest_alert"]>;
  let latestOpenAlert: Alert | null = null;
  let latestRecoveredAlert: (Alert & { recovered_at: string }) | null = null;
  let openCount = 0;
  for (const receipt of pairReceipts) {
    if (!missingDestination(receipt, workflow)) continue;

    const openedAt = firstProcessedAt(receipt);
    if (openedAt === null) continue;
    const alert = {
      receipt_id: receipt.id,
      opened_at: iso(openedAt),
      recovered_at: null,
    };
    const closedAt = recoveries.get(receipt.id);
    if (closedAt !== undefined && closedAt >= openedAt) {
      recoveryTimes.push(closedAt - openedAt);
      const recoveredAt = iso(closedAt);
      if (
        !latestRecoveredAlert ||
        recoveredAt > latestRecoveredAlert.recovered_at
      ) {
        latestRecoveredAlert = { ...alert, recovered_at: recoveredAt };
      }
    } else {
      openCount += 1;
      if (!latestOpenAlert || alert.opened_at > latestOpenAlert.opened_at)
        latestOpenAlert = alert;
    }
  }

  return {
    processed_attempt_count: processed,
    failed_attempt_count: failed,
    queue_sample_count: 0,
    queue_p95_ms: null,
    recovery_count: recoveryTimes.length,
    median_recovery_ms: medianMilliseconds(recoveryTimes),
    review_count: reviewTimes.length,
    median_review_ms: medianMilliseconds(reviewTimes),
    open_alert_count: openCount,
    latest_alert: latestOpenAlert ?? latestRecoveredAlert,
  };
}

function snapshot(
  state: State,
  workflow: Workflow,
  now: number,
  cursor?: string,
  includeOperations = false,
) {
  const offset = receiptOffset(state, cursor);
  const page = state.receipts.slice(offset, offset + PAGE_SIZE);
  const repairedIds = new Set(
    state.receipts
      .filter(recoveredRepair)
      .map((item) => item.parent_receipt_id),
  );
  const repair = state.receipts.find(
    (receipt) =>
      receipt.repair_outcome &&
      receipt.form_id === state.monitor?.form_id &&
      receipt.sequence_id === state.monitor.sequence_id,
  );
  return welcomeSequenceHealthSchema.parse({
    ...state,
    connection_id: state.connection_id ?? null,
    next_receipt_cursor:
      state.receipts.length > offset + PAGE_SIZE ? page.at(-1)?.id : null,
    pending_attempt_id: null,
    latest_repair_outcome: repair?.repair_outcome
      ? { ...repair.repair_outcome, lookup_trace: repair.lookup_trace ?? null }
      : null,
    forms: workflow.sources,
    sequences: workflow.destinations,
    report: reportFor(state, workflow, now),
    ...(includeOperations === true
      ? { operations: operationsFor(state, workflow) }
      : {}),
    receipts: page.map((receipt) => ({
      ...receipt,
      repairable:
        repairCandidate(receipt, state.monitor, workflow) &&
        !repairedIds.has(receipt.id),
      attempts: receipt.attempts?.slice(-10),
    })),
  });
}

const FIXTURE_BUYER_ID = 502;

function sourceEvent(
  workflow: Workflow,
  subject: number,
  resource: number,
  time: number,
): WireEvent {
  const base = { id: crypto.randomUUID(), created: iso(time) };
  if (workflow.sourceEventType === "purchase.created") {
    return {
      ...base,
      type: workflow.sourceEventType,
      data: {
        order: { id: subject },
        product: { id: resource },
        subscriber: { id: FIXTURE_BUYER_ID },
      },
    };
  }
  return {
    ...base,
    type: workflow.sourceEventType,
    data: { subscriber: { id: subject }, form: { id: resource } },
  };
}

function destinationEvent(
  workflow: Workflow,
  subject: number,
  resource: number,
  time: number,
  eventId: string = crypto.randomUUID(),
  buyerId: number = FIXTURE_BUYER_ID,
): WireEvent {
  const base = { id: eventId, created: iso(time) };
  if (workflow.destinationEventType === "subscriber.tag_added") {
    return {
      ...base,
      type: workflow.destinationEventType,
      data: {
        order: { id: subject },
        tag: { id: resource },
        subscriber: { id: buyerId },
      },
    };
  }
  return {
    ...base,
    type: workflow.destinationEventType,
    data: { subscriber: { id: subject }, sequence: { id: resource } },
  };
}

function fixtureEvents(
  workflow: Workflow,
  id: string,
  kind: FixtureReceipt["kind"],
  monitor: NonNullable<State["monitor"]>,
  now: number,
): WireEvent[] {
  const fromSource = (subject: number, offset: number) =>
    sourceEvent(workflow, subject, Number(monitor.form_id), now - offset);
  const atDestination = (subject: number, offset: number) =>
    destinationEvent(
      workflow,
      subject,
      Number(monitor.sequence_id),
      now - offset,
    );
  const subject = Number.parseInt(id.replaceAll("-", "").slice(0, 12), 16) * 4;
  if (kind === "baseline") {
    // Deliver the destination event first to exercise the event-time join.
    return [
      atDestination(subject, 48 * HOUR - 20 * MINUTE),
      fromSource(subject, 48 * HOUR),
      fromSource(subject + 1, 48 * HOUR),
      fromSource(subject + 2, 4 * HOUR),
    ];
  }

  const source = fromSource(subject, 26 * HOUR);
  return workflow.allowsFutureSimulation && monitor.simulation_approved
    ? [atDestination(subject, 26 * HOUR - 10 * MINUTE), source]
    : [source];
}

const encoder = new TextEncoder();

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function fixtureBodies(events: WireEvent[], deliveryId: number) {
  const batches = new Map<WireEvent["type"], WireEvent[]>();
  for (const event of events) {
    const batch = batches.get(event.type) ?? [];
    batch.push(event);
    batches.set(event.type, batch);
  }
  return Array.from(batches.values(), (batch) =>
    JSON.stringify({ delivery_id: deliveryId, events: batch }),
  );
}

function receiptBodies(receipt: FixtureReceipt) {
  return (
    receipt.fixture_bodies ??
    fixtureBodies(receipt.events, Date.parse(receipt.received_at))
  );
}

function receiptDigest(
  version: string,
  bodies: string[],
  fixture?: LookupFixture,
  trace?: WelcomeLookupTrace | null,
) {
  return sha256(
    JSON.stringify(
      fixture ? [version, bodies, fixture, trace] : [version, bodies],
    ),
  );
}

async function repairedDestinationBody(
  workflow: Workflow,
  receipt: FixtureReceipt,
  originalBody: string,
  trace: WelcomeLookupTrace,
  now: number,
) {
  const [source, ...extra] = await signedFixtureBatch(originalBody, now);
  if (
    source?.type !== workflow.sourceEventType ||
    extra.length > 0 ||
    String(resourceId(source)) !== receipt.form_id
  ) {
    throw new Error("The reviewed delivery did not match this repair.");
  }
  const key = await sha256(
    `${receipt.parent_receipt_id}:${workflow.repairedEventKey}`,
  );
  const id = `${key.slice(0, 8)}-${key.slice(8, 12)}-5${key.slice(13, 16)}-a${key.slice(17, 20)}-${key.slice(20, 32)}`;
  const delay =
    workflow.repairDelayMinutes === null
      ? (trace.steps.at(-1)?.elapsed_seconds ?? 0) * 1_000
      : workflow.repairDelayMinutes * MINUTE;
  const destination = destinationEvent(
    workflow,
    subjectId(source),
    Number(receipt.sequence_id),
    Date.parse(source.created) + delay,
    id,
    source.data.subscriber.id,
  );
  return fixtureBodies([destination], Date.parse(receipt.received_at))[0];
}

async function signedFixtureBatch(body: string, now: number) {
  // This key signs synthetic, browser-generated data. It cannot authenticate a real Kit account.
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode("kit-growth-welcome-synthetic-fixture"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const timestamp = Math.floor(now / 1_000);
  const bytes = encoder.encode(`${timestamp}.${body}`);
  const signature = await crypto.subtle.sign("HMAC", key, bytes);
  if (!(await crypto.subtle.verify("HMAC", key, signature, bytes))) {
    throw new Error("Sample delivery signature did not match.");
  }
  return batchSchema.parse(JSON.parse(body)).events;
}

async function process(
  state: State,
  workflow: Workflow,
  receipt: FixtureReceipt,
  now: number,
  operation: "delivery" | "replay" = "delivery",
  requestId?: string,
) {
  const started = performance.now();
  const known = new Set(state.events.map((event) => event.id));
  let bodies = receiptBodies(receipt);
  let trace = receipt.lookup_trace;
  if (receipt.lookup_fixture && !trace) {
    trace = adapterReplay(receipt.lookup_fixture);
    if (trace.result === "recovered") {
      if (bodies.length !== 1)
        throw new Error("The reviewed delivery did not match this repair.");
      bodies = [
        await repairedDestinationBody(workflow, receipt, bodies[0], trace, now),
        ...bodies,
      ];
    }
  }
  const version = receipt.fixture_version ?? workflow.fixtureVersion;
  const digest = await receiptDigest(
    version,
    bodies,
    receipt.lookup_fixture,
    trace,
  );
  if (receipt.fixture_sha256 && receipt.fixture_sha256 !== digest)
    throw new Error("The saved fixture did not match its digest.");

  let duplicateCount = 0;
  let eventCount = 0;
  const before =
    receipt.kind === "repair" && !receipt.repair_outcome
      ? totals(state, workflow, now)
      : null;
  for (const body of bodies) {
    const verified = await signedFixtureBatch(body, now);
    eventCount += verified.length;
    for (const event of verified) {
      if (
        event.type !== workflow.sourceEventType &&
        event.type !== workflow.destinationEventType
      ) {
        throw new Error("The saved delivery does not belong to this workflow.");
      }
      if (known.has(event.id)) {
        duplicateCount += 1;
        continue;
      }
      known.add(event.id);
      state.events.push({
        ...event,
        monitor_pair: `${receipt.form_id}/${receipt.sequence_id}`,
      });
    }
  }
  const result = {
    status: "processed" as const,
    error_code: null,
    processed_at: iso(now),
    event_count: eventCount,
    duplicate_count: duplicateCount,
    queue_age_ms: 0,
    processing_ms: Math.round(performance.now() - started),
  };
  const number = (receipt.attempt_count ?? 0) + 1;
  const processed = {
    ...receipt,
    ...result,
    fixture_version: version,
    fixture_bodies: bodies,
    fixture_sha256: digest,
    lookup_trace: trace,
    attempt_count: number,
    repair_outcome: before
      ? { before, after: totals(state, workflow, now) }
      : receipt.repair_outcome,
    attempts: [
      ...(receipt.attempts ?? []),
      {
        ...result,
        id: crypto.randomUUID(),
        number,
        operation,
        request_id: requestId,
        queued_at: iso(now),
        expires_at: iso(now + ATTEMPT_EXPIRY),
      },
    ],
  };
  const index = state.receipts.findIndex((item) => item.id === receipt.id);
  if (index < 0) state.receipts.unshift(processed);
  else state.receipts[index] = processed;
}

function totals(state: State, workflow: Workflow, now: number) {
  const report = reportFor(state, workflow, now);
  if (!report) throw new Error(`Choose a ${workflow.resourceChoice} first.`);
  return {
    eligible_count: report.eligible_count,
    enrolled_count: report.enrolled_count,
  };
}

function missingDestination(receipt: FixtureReceipt, workflow: Workflow) {
  return (
    receipt.kind === "sample_signup" &&
    receipt.events.length === 1 &&
    receipt.events[0].type === workflow.sourceEventType
  );
}

function repairCandidate(
  receipt: FixtureReceipt,
  monitor: State["monitor"],
  workflow: Workflow,
) {
  return (
    missingDestination(receipt, workflow) &&
    receipt.status === "processed" &&
    receipt.form_id === monitor?.form_id &&
    receipt.sequence_id === monitor.sequence_id
  );
}

function recoveredRepair(receipt: FixtureReceipt) {
  const { repair_outcome: outcome, lookup_trace: trace } = receipt;
  return (
    receipt.kind === "repair" &&
    (trace
      ? trace.result === "recovered" && trace.status === 200
      : Boolean(
          outcome &&
          outcome.after.enrolled_count > outcome.before.enrolled_count,
        ))
  );
}

async function repairSample(
  state: State,
  workflow: Workflow,
  input: Extract<WelcomeSequenceCommand, { command: "approve_simulation" }>,
  now: number,
) {
  if (!input.evidence_digest || !/^[0-9a-f]{64}$/.test(input.evidence_digest))
    throw new Error("This repair needs a reviewed evidence digest.");

  const reviewDuration = receiptSummary.shape.review_duration_ms.safeParse(
    input.review_duration_ms,
  );
  if (!reviewDuration.success) {
    throw new Error(
      "Review time must be a whole number of milliseconds between zero and one day.",
    );
  }

  const original = state.receipts.find(
    (receipt) => receipt.id === input.repair_receipt_id,
  );
  if (!original || !repairCandidate(original, state.monitor, workflow))
    throw new Error(`Choose a processed ${workflow.missingDestination}.`);

  const existing = state.receipts.find(
    (receipt) => receipt.id === input.request_id,
  );
  const defaultFixtureId = workflow.fixtureIds[0];
  const fixtureId = input.repair_fixture_id ?? defaultFixtureId;
  if (existing) {
    if (
      existing.kind !== "repair" ||
      existing.parent_receipt_id !== original.id ||
      existing.evidence_digest !== input.evidence_digest ||
      (existing.repair_fixture_id ?? defaultFixtureId) !== fixtureId
    )
      throw new Error("This repair request already belongs to another review.");
    return;
  }
  if (
    state.receipts.some(
      (item) =>
        item.parent_receipt_id === original.id &&
        (recoveredRepair(item) || item.repair_fixture_id === fixtureId),
    )
  )
    throw new Error(
      "This delivery already has a recovery receipt. Replay that delivery to retry.",
    );
  if (input.evidence_digest !== repairEvidence.evidence_digest)
    throw new Error(
      "The verified repair changed. Refresh the page before reviewing.",
    );

  const fixture = await lookupFixture(workflow, fixtureId);
  const originalBodies = receiptBodies(original);
  if (
    original.fixture_sha256 &&
    original.fixture_sha256 !==
      (await receiptDigest(
        original.fixture_version ?? workflow.fixtureVersion,
        originalBodies,
      ))
  ) {
    throw new Error("The saved fixture did not match its digest.");
  }
  await process(
    state,
    workflow,
    {
      id: input.request_id,
      kind: "repair",
      parent_receipt_id: original.id,
      evidence_digest: input.evidence_digest,
      fixture_version: workflow.repairVersion,
      repair_fixture_id: fixtureId,
      lookup_fixture: fixture,
      reviewed_by_user_id: DEMO_WELCOME_REVIEWER,
      reviewed_at: iso(now),
      review_duration_ms: reviewDuration.data ?? null,
      form_id: original.form_id,
      sequence_id: original.sequence_id,
      status: "queued",
      received_at: iso(now),
      processed_at: null,
      event_count: 0,
      error_code: null,
      events: original.events,
      fixture_bodies: originalBodies,
    },
    now,
  );
}

function requireActive(state: State) {
  if (state.status !== "connected")
    throw new Error("Connect the sample account to continue.");
}

async function addSample(
  state: State,
  workflow: Workflow,
  kind: FixtureReceipt["kind"],
  id: string,
  now: number,
) {
  const monitor = state.monitor;
  if (!monitor) throw new Error(`Choose a ${workflow.resourceChoice} first.`);
  await process(
    state,
    workflow,
    {
      id,
      kind,
      form_id: monitor.form_id,
      sequence_id: monitor.sequence_id,
      ...(kind === "simulation"
        ? { reviewed_by_user_id: DEMO_WELCOME_REVIEWER, reviewed_at: iso(now) }
        : {}),
      status: "queued",
      received_at: iso(now),
      processed_at: null,
      event_count: 0,
      error_code: null,
      events: fixtureEvents(workflow, id, kind, monitor, now),
    },
    now,
  );
}

async function applyCommand(
  state: State,
  workflow: Workflow,
  input: WelcomeSequenceCommand,
  now: number,
) {
  if (
    input.command !== "connect" &&
    (input.connection_id ||
      input.command === "sample_signup" ||
      input.command === "approve_simulation") &&
    input.connection_id !== state.connection_id
  ) {
    throw new Error(
      "The sample account has changed. Refresh before continuing.",
    );
  }
  switch (input.command) {
    case "connect":
      if (state.status === "disconnected")
        state.connection_id = crypto.randomUUID();
      if (state.status === "disconnected" || state.status === "expired") {
        state.status = "connected";
      }
      break;
    case "disconnect":
      Object.assign(state, empty());
      break;
    case "pause":
      requireActive(state);
      state.status = "paused";
      break;
    case "resume":
      if (state.status !== "paused")
        throw new Error("Only a paused connection can resume.");
      state.status = "connected";
      break;
    case "expire":
      requireActive(state);
      state.status = "expired";
      break;
    case "configure": {
      requireActive(state);
      if (
        !workflow.sources.some((source) => source.id === input.form_id) ||
        !workflow.destinations.some(
          (destination) => destination.id === input.sequence_id,
        )
      ) {
        throw new Error(
          `Choose an available sample ${workflow.resourceChoice}.`,
        );
      }
      if (
        state.monitor?.form_id === input.form_id &&
        state.monitor.sequence_id === input.sequence_id
      )
        return;
      state.monitor = {
        form_id: input.form_id,
        sequence_id: input.sequence_id,
        simulation_approved: false,
      };
      const hasBaseline = state.receipts.some(
        (receipt) =>
          receipt.kind === "baseline" &&
          receipt.form_id === input.form_id &&
          receipt.sequence_id === input.sequence_id,
      );
      if (!hasBaseline)
        await addSample(state, workflow, "baseline", crypto.randomUUID(), now);
      break;
    }
    case "sample_signup":
    case "approve_simulation": {
      requireActive(state);
      if (!state.monitor)
        throw new Error(`Choose a ${workflow.resourceChoice} first.`);
      if (
        input.form_id !== state.monitor.form_id ||
        input.sequence_id !== state.monitor.sequence_id
      ) {
        throw new Error(
          `This monitor changed. Review the current ${workflow.resourceChoice} before continuing.`,
        );
      }
      if (input.command === "approve_simulation") {
        if (input.repair_receipt_id) {
          await repairSample(state, workflow, input, now);
          return;
        }
        if (!workflow.allowsFutureSimulation) {
          throw new Error("Choose a test purchase to review the tag repair.");
        }
      }
      const kind =
        input.command === "sample_signup" ? "sample_signup" : "simulation";
      const previous = state.receipts.find(
        (receipt) => receipt.id === input.request_id,
      );
      if (previous) {
        if (
          previous.kind !== kind ||
          previous.form_id !== state.monitor.form_id ||
          previous.sequence_id !== state.monitor.sequence_id
        ) {
          throw new Error(
            "This sample request already belongs to another action.",
          );
        }
        return;
      }
      if (kind === "simulation") state.monitor.simulation_approved = true;
      await addSample(state, workflow, kind, input.request_id, now);
      break;
    }
    case "replay": {
      requireActive(state);
      const receipt = state.receipts.find(
        (item) => item.id === input.receipt_id,
      );
      if (!receipt) throw new Error("Sample delivery was not found.");
      if (
        receipt.attempts?.some(
          (attempt) => attempt.request_id === input.request_id,
        )
      )
        return;
      await process(state, workflow, receipt, now, "replay", input.request_id);
      break;
    }
  }
}

export function createDemoWelcomeSequenceRepository(
  clock = Date.now,
  workflowKey: IntegrationHealthWorkflow = "welcome-sequence-health",
): WelcomeSequenceRepository {
  const workflow = workflows[workflowKey];
  return {
    get: (cursor, includeOperations) =>
      transactWelcomeSequenceDemo(workflowKey, async () =>
        snapshot(
          load(workflowKey),
          workflow,
          clock(),
          cursor,
          includeOperations,
        ),
      ),
    run: (command, cursor) =>
      transactWelcomeSequenceDemo(workflowKey, async () => {
        const state = load(workflowKey);
        const now = clock();
        const preservedCursor =
          command.command === "replay" ? cursor : undefined;
        receiptOffset(state, preservedCursor);
        await applyCommand(state, workflow, command, now);
        const next = snapshot(state, workflow, now, preservedCursor);
        writeWelcomeSequenceDemo(workflowKey, JSON.stringify(state));
        return next;
      }),
  };
}
