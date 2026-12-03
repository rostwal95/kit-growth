import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import repairEvidence from "@/lib/demo/maintenance/kitRateLimitRecordedRun.json";
import { createDemoWelcomeSequenceRepository } from "@/lib/demo/welcomeSequence";
import {
  readWelcomeSequenceDemo,
  resetWelcomeSequenceDemo,
} from "@/lib/demo/welcomeSequenceStore";
import { DEMO_WELCOME_REVIEWER } from "@/lib/welcomeSequenceHealth";

const baseline = Date.parse("2026-12-01T12:00:00Z");
const signup = "f522be65-cafe-4bd6-b023-d1d6d9fb95de";
const approval = "4ca47c15-36a0-4360-8f11-33c023c6672c";
const replay = "7ee80088-36d9-46f3-8cc6-f2229c787941";
const pair = { form_id: "101", sequence_id: "201" } as const;
const purchasePair = { form_id: "402", sequence_id: "302" } as const;
const testSignup = (connection_id: string) =>
  ({
    command: "sample_signup",
    connection_id,
    request_id: signup,
    ...pair,
  }) as const;
const approve = (connection_id: string) =>
  ({
    command: "approve_simulation",
    connection_id,
    request_id: approval,
    ...pair,
  }) as const;

describe("browser-local integration health", () => {
  beforeEach(() => resetWelcomeSequenceDemo());
  afterEach(() => vi.restoreAllMocks());

  it.each([
    {
      key: "welcome-sequence-health",
      monitor: pair,
      other: { form_id: "102", sequence_id: "202" },
    },
    {
      key: "purchase-to-tag-health",
      monitor: purchasePair,
      other: { form_id: "401", sequence_id: "301" },
    },
  ] as const)(
    "summarizes actual attempts and review/recovery timing for $key",
    async ({ key, monitor, other }) => {
      let now = baseline;
      const repo = createDemoWelcomeSequenceRepository(() => now, key);
      const { connection_id: connection } = await repo.run({
        command: "connect",
      });
      await repo.run({ command: "configure", ...monitor });
      expect((await repo.get()).operations).toBeUndefined();
      expect((await repo.get(undefined, true)).operations).toEqual({
        processed_attempt_count: 1,
        failed_attempt_count: 0,
        queue_sample_count: 0,
        queue_p95_ms: null,
        recovery_count: 0,
        median_recovery_ms: null,
        review_count: 0,
        median_review_ms: null,
        open_alert_count: 0,
        latest_alert: null,
      });

      now += 1_000;
      const opened = new Date(now).toISOString();
      await repo.run({ ...testSignup(connection!), ...monitor });
      expect((await repo.get(undefined, true)).operations).toMatchObject({
        processed_attempt_count: 2,
        open_alert_count: 1,
        latest_alert: {
          receipt_id: signup,
          opened_at: opened,
          recovered_at: null,
        },
      });
      now += 3_025;
      const recovered = new Date(now).toISOString();
      const repair = {
        ...approve(connection!),
        ...monitor,
        repair_receipt_id: signup,
        evidence_digest: repairEvidence.evidence_digest,
        review_duration_ms: 701,
      };
      await expect(
        repo.run({ ...repair, review_duration_ms: 86_400_001 }),
      ).rejects.toThrow("Review time");
      await expect(
        repo.run({ ...repair, review_duration_ms: 1.25 }),
      ).rejects.toThrow("Review time");
      const accepted = await repo.run(repair);
      expect(accepted.receipts[0].review_duration_ms).toBe(701);
      const acceptedRetry = await repo.run({
        ...repair,
        review_duration_ms: 500,
      });
      expect(acceptedRetry.receipts[0].review_duration_ms).toBe(701);
      expect((await repo.get(undefined, true)).operations).toMatchObject({
        processed_attempt_count: 3,
        recovery_count: 1,
        median_recovery_ms: 3_025,
        review_count: 1,
        median_review_ms: 701,
        open_alert_count: 0,
        latest_alert: {
          receipt_id: signup,
          opened_at: opened,
          recovered_at: recovered,
        },
      });

      now += 5_000;
      const reloaded = createDemoWelcomeSequenceRepository(() => now, key);
      const replayAction = {
        command: "replay",
        request_id: replay,
        receipt_id: approval,
      } as const;
      await reloaded.run(replayAction);
      await reloaded.run(replayAction);
      expect((await reloaded.get(undefined, true)).operations).toMatchObject({
        processed_attempt_count: 4,
        median_recovery_ms: 3_025,
        median_review_ms: 701,
        latest_alert: {
          receipt_id: signup,
          opened_at: opened,
          recovered_at: recovered,
        },
      });

      const later = {
        ...testSignup(connection!),
        ...monitor,
        request_id: crypto.randomUUID(),
      };
      const laterOpened = new Date(now).toISOString();
      await reloaded.run(later);
      expect((await reloaded.get(undefined, true)).operations).toMatchObject({
        open_alert_count: 1,
        recovery_count: 1,
        latest_alert: {
          receipt_id: later.request_id,
          opened_at: laterOpened,
          recovered_at: null,
        },
      });
      now += 2_000;
      await reloaded.run({
        ...repair,
        request_id: crypto.randomUUID(),
        repair_receipt_id: later.request_id,
        review_duration_ms: 702,
      });
      expect((await reloaded.get(undefined, true)).operations).toMatchObject({
        processed_attempt_count: 6,
        open_alert_count: 0,
        recovery_count: 2,
        median_recovery_ms: 2_513,
        review_count: 2,
        median_review_ms: 702,
      });
      await reloaded.run({ command: "configure", ...other });
      expect((await reloaded.get(undefined, true)).operations).toMatchObject({
        processed_attempt_count: 7,
        open_alert_count: 0,
        recovery_count: 0,
        review_count: 0,
        latest_alert: null,
      });
    },
  );

  it("uses the same reviewed repair and replay for distinct purchases by one synthetic buyer", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const clock = () => baseline;
    const purchases = createDemoWelcomeSequenceRepository(
      clock,
      "purchase-to-tag-health",
    );
    const welcome = createDemoWelcomeSequenceRepository(clock);
    const { connection_id: purchaseConnection } = await purchases.run({
      command: "connect",
    });
    const { connection_id: welcomeConnection } = await welcome.run({
      command: "connect",
    });
    expect(purchaseConnection).not.toBe(welcomeConnection);
    await welcome.run({ command: "configure", ...pair });
    await welcome.run(testSignup(welcomeConnection!));

    const configured = await purchases.run({
      command: "configure",
      ...purchasePair,
    });
    expect(configured.forms).toEqual([
      { id: "401", name: "Sunday Dispatch Course" },
      { id: "402", name: "Field Notes Workshop" },
    ]);
    expect(configured.sequences).toEqual([
      { id: "301", name: "Course buyer" },
      { id: "302", name: "Workshop buyer" },
    ]);
    expect(configured.report).toMatchObject({
      eligible_count: 2,
      enrolled_count: 1,
      pending_count: 1,
      median_minutes: 20,
    });
    const sample = { ...testSignup(purchaseConnection!), ...purchasePair };
    const missed = await purchases.run(sample);
    expect((await purchases.run(sample)).receipts).toHaveLength(2);
    expect(missed.report).toMatchObject({
      eligible_count: 3,
      enrolled_count: 1,
    });
    expect(missed.receipts[0]).toMatchObject({
      repairable: true,
      fixture_version: "purchase-to-tag-v1",
    });
    await expect(
      purchases.run({ ...approve(purchaseConnection!), ...purchasePair }),
    ).rejects.toThrow("Choose a test purchase");

    const repair = {
      ...approve(purchaseConnection!),
      ...purchasePair,
      repair_receipt_id: signup,
      evidence_digest: repairEvidence.evidence_digest,
    };
    await expect(
      purchases.run({ ...repair, repair_fixture_id: "welcome-recovery" }),
    ).rejects.toThrow("supported repair fixture");
    const repaired = await purchases.run(repair);
    expect(repaired.receipts[0]).toMatchObject({
      id: approval,
      fixture_version: "purchase-to-tag-v2",
      repair_fixture_id: "tag-handoff",
      reviewed_by_user_id: DEMO_WELCOME_REVIEWER,
      parent_receipt_id: signup,
      duplicate_count: 1,
      lookup_trace: {
        fixture_id: "tag-handoff",
        result: "recovered",
        status: 200,
        attempts: 3,
        retry_delays_seconds: [60, 120],
        steps: [
          { attempt: 1, elapsed_seconds: 0, status: 429 },
          { attempt: 2, elapsed_seconds: 60, status: 429 },
          { attempt: 3, elapsed_seconds: 180, status: 200 },
        ],
      },
    });
    expect(repaired.report).toMatchObject({
      eligible_count: 3,
      enrolled_count: 2,
      median_minutes: 11.5,
    });
    expect(repaired.monitor?.simulation_approved).toBe(false);
    expect((await welcome.get()).report).toMatchObject({
      eligible_count: 3,
      enrolled_count: 1,
    });

    const stored = JSON.parse(
      readWelcomeSequenceDemo("purchase-to-tag-health")!,
    ) as {
      events: Array<{
        type: string;
        data: {
          subscriber: { id: number };
          order: { id: number };
          tag?: { id: number };
        };
      }>;
    };
    const purchaseEvents = stored.events.filter(
      (event) => event.type === "purchase.created",
    );
    expect(
      new Set(purchaseEvents.map((event) => event.data.subscriber.id)).size,
    ).toBe(1);
    expect(
      new Set(purchaseEvents.map((event) => event.data.order.id)).size,
    ).toBe(4);
    expect(stored.events.at(-1)?.data.tag?.id).toBe(302);
    expect(stored.events.at(-1)?.data.order.id).toBe(
      purchaseEvents.at(-1)?.data.order.id,
    );

    const reloaded = createDemoWelcomeSequenceRepository(
      clock,
      "purchase-to-tag-health",
    );
    const replayPurchase = {
      command: "replay",
      receipt_id: approval,
      request_id: replay,
      connection_id: purchaseConnection!,
    } as const;
    await reloaded.run({ command: "pause" });
    await expect(reloaded.run(replayPurchase)).rejects.toThrow("Connect");
    expect((await welcome.get()).status).toBe("connected");
    await reloaded.run({ command: "resume" });
    await reloaded.run(replayPurchase);
    const replayed = await reloaded.run(replayPurchase);
    expect(replayed.receipts[0]).toMatchObject({
      attempt_count: 2,
      fixture_sha256: repaired.receipts[0].fixture_sha256,
      lookup_trace: repaired.receipts[0].lookup_trace,
      duplicate_count: 2,
    });
    expect(replayed.report).toEqual(repaired.report);
    expect(fetchSpy).not.toHaveBeenCalled();

    await resetWelcomeSequenceDemo();
    expect(await reloaded.get()).toMatchObject({
      status: "disconnected",
      receipts: [],
      report: null,
    });
    expect(await welcome.get()).toMatchObject({
      status: "disconnected",
      receipts: [],
      report: null,
    });
  });

  it("rebuilds the metric from event-time joins and skips repeated deliveries", async () => {
    let now = baseline;
    const repo = createDemoWelcomeSequenceRepository(() => now);
    expect(await repo.get()).toMatchObject({
      report: null,
      status: "disconnected",
    });
    const { connection_id: connection } = await repo.run({
      command: "connect",
    });
    let state = await repo.run({
      command: "configure",
      form_id: "101",
      sequence_id: "201",
    });
    expect(state.report).toMatchObject({
      eligible_count: 2,
      enrolled_count: 1,
      pending_count: 1,
      median_minutes: 20,
      enrollment_rate: 0.5,
    });

    await repo.run(testSignup(connection!));
    await repo.run(testSignup(connection!));
    state = await repo.run(approve(connection!));
    expect(state.report).toMatchObject({
      eligible_count: 4,
      enrolled_count: 2,
      median_minutes: 15,
    });
    const receipt = state.receipts.find((item) => item.id === approval)!;
    state = await repo.run({
      command: "replay",
      receipt_id: receipt.id,
      request_id: replay,
    });
    expect(state.receipts[0]).toMatchObject({
      id: receipt.id,
      attempt_count: 2,
      duplicate_count: 2,
    });
    expect(state.receipts[0].attempts).toMatchObject([
      { operation: "delivery", duplicate_count: 0 },
      { operation: "replay", duplicate_count: 2 },
    ]);
    expect(state.receipts[0].fixture_sha256).toBe(receipt.fixture_sha256);
    expect(state.report).toMatchObject({
      eligible_count: 4,
      enrolled_count: 2,
    });

    now += 20 * 60 * 60 * 1_000;
    state = await createDemoWelcomeSequenceRepository(() => now).get();
    expect(state.report).toMatchObject({
      eligible_count: 5,
      enrolled_count: 2,
      pending_count: 0,
    });
  });

  it("isolates selected pairs and stops sample work while paused or expired", async () => {
    const repo = createDemoWelcomeSequenceRepository(() => baseline);
    const { connection_id: connection } = await repo.run({
      command: "connect",
    });
    await repo.run({
      command: "configure",
      form_id: "101",
      sequence_id: "201",
    });
    await repo.run(approve(connection!));
    let state = await repo.run({
      command: "configure",
      form_id: "101",
      sequence_id: "202",
    });
    expect(state.report).toMatchObject({
      eligible_count: 2,
      enrolled_count: 1,
    });
    await expect(repo.run(approve(connection!))).rejects.toThrow(
      "This monitor changed",
    );
    await expect(repo.run(testSignup(connection!))).rejects.toThrow(
      "This monitor changed",
    );
    state = await repo.run({
      command: "configure",
      form_id: "101",
      sequence_id: "201",
    });
    expect(state.report).toMatchObject({
      eligible_count: 3,
      enrolled_count: 2,
    });

    await repo.run({ command: "pause" });
    await expect(repo.run(testSignup(connection!))).rejects.toThrow("Connect");
    await repo.run({ command: "resume" });
    await repo.run({ command: "expire" });
    await expect(repo.run(testSignup(connection!))).rejects.toThrow("Connect");
    expect(await repo.run({ command: "connect" })).toMatchObject({
      status: "connected",
      report: { eligible_count: 3 },
    });
    expect(await repo.run({ command: "disconnect" })).toMatchObject({
      status: "disconnected",
      report: null,
      receipts: [],
    });
  });

  it("repairs the original signup once and replays the same reviewed bytes after reload", async () => {
    const clock = () => baseline;
    const repo = createDemoWelcomeSequenceRepository(clock);
    const { connection_id: connection } = await repo.run({
      command: "connect",
    });
    await repo.run({ command: "configure", ...pair });
    const before = await repo.run(testSignup(connection!));
    expect(
      before.receipts.find((receipt) => receipt.id === signup)?.repairable,
    ).toBe(true);
    const repair = {
      ...approve(connection!),
      repair_receipt_id: signup,
      evidence_digest: repairEvidence.evidence_digest,
    };
    await expect(
      repo.run({ ...repair, evidence_digest: "b".repeat(64) }),
    ).rejects.toThrow("The verified repair changed");
    const first = await repo.run(repair);
    expect(first.report).toMatchObject({
      eligible_count: 3,
      enrolled_count: 2,
    });
    expect(first.monitor?.simulation_approved).toBe(false);
    const receipt = first.receipts.find((item) => item.kind === "repair");
    expect(receipt).toMatchObject({
      parent_receipt_id: signup,
      evidence_digest: repair.evidence_digest,
      reviewed_by_user_id: DEMO_WELCOME_REVIEWER,
      reviewed_at: new Date(baseline).toISOString(),
      duplicate_count: 1,
      repair_fixture_id: "welcome-recovery",
      fixture_version: "welcome-sequence-v2",
      lookup_trace: {
        fixture_id: "welcome-recovery",
        result: "recovered",
        status: 200,
        attempts: 2,
        retry_delays_seconds: [60],
        steps: [
          { attempt: 1, elapsed_seconds: 0, status: 429 },
          { attempt: 2, elapsed_seconds: 60, status: 200 },
        ],
      },
      repair_outcome: {
        before: { eligible_count: 3, enrolled_count: 1 },
        after: { eligible_count: 3, enrolled_count: 2 },
      },
    });
    expect(
      (await repo.run(repair)).receipts.filter(
        (item) => item.kind === "repair",
      ),
    ).toHaveLength(1);
    await expect(
      repo.run({ ...repair, request_id: crypto.randomUUID() }),
    ).rejects.toThrow("already has a recovery receipt");
    const other = crypto.randomUUID();
    await repo.run({ ...testSignup(connection!), request_id: other });
    await expect(
      repo.run({ ...repair, repair_receipt_id: other }),
    ).rejects.toThrow("another review");

    const reloaded = createDemoWelcomeSequenceRepository(clock);
    const action = {
      command: "replay",
      receipt_id: receipt!.id,
      request_id: replay,
    } as const;
    await reloaded.run(action);
    const after = await reloaded.run(action);
    const result = after.receipts.find((item) => item.kind === "repair");
    expect(result).toMatchObject({
      attempt_count: 2,
      fixture_sha256: receipt!.fixture_sha256,
      lookup_trace: receipt!.lookup_trace,
      duplicate_count: 2,
      repair_outcome: receipt!.repair_outcome,
      attempts: [
        { operation: "delivery", duplicate_count: 1 },
        { operation: "replay", duplicate_count: 2 },
      ],
    });
    expect(after.report).toMatchObject({
      eligible_count: 4,
      enrolled_count: 2,
    });
  });

  it("pins an exhausted adapter replay and allows a separately reviewed recovery for the same signup", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Unexpected network request"));
    const clock = () => baseline;
    const repo = createDemoWelcomeSequenceRepository(clock);
    const { connection_id: connection } = await repo.run({
      command: "connect",
    });
    await repo.run({ command: "configure", ...pair });
    await repo.run(testSignup(connection!));

    const input = {
      ...approve(connection!),
      repair_receipt_id: signup,
      evidence_digest: repairEvidence.evidence_digest,
      repair_fixture_id: "welcome-exhausted",
      review_duration_ms: 250,
    } as const;
    const exhausted = await repo.run(input);
    const receipt = exhausted.receipts.find((item) => item.kind === "repair")!;
    expect(receipt).toMatchObject({
      status: "processed",
      event_count: 1,
      duplicate_count: 1,
      repair_fixture_id: "welcome-exhausted",
      lookup_trace: {
        fixture_id: "welcome-exhausted",
        result: "rate_limit_exhausted",
        status: 429,
        attempts: 3,
        retry_delays_seconds: [60, 120],
        steps: [
          { attempt: 1, elapsed_seconds: 0, status: 429 },
          { attempt: 2, elapsed_seconds: 60, status: 429 },
          { attempt: 3, elapsed_seconds: 180, status: 429 },
        ],
      },
    });
    const unchanged = { eligible_count: 3, enrolled_count: 1 };
    expect(exhausted.report).toMatchObject(unchanged);
    expect(exhausted.latest_repair_outcome).toEqual({
      before: unchanged,
      after: unchanged,
      lookup_trace: receipt.lookup_trace,
    });
    expect((await repo.get(undefined, true)).operations).toMatchObject({
      processed_attempt_count: 3,
      failed_attempt_count: 0,
      open_alert_count: 1,
      recovery_count: 0,
      median_recovery_ms: null,
      review_count: 1,
      median_review_ms: 250,
    });
    expect(
      exhausted.receipts.find((item) => item.id === signup)?.repairable,
    ).toBe(true);

    const reloaded = createDemoWelcomeSequenceRepository(clock);
    expect((await reloaded.get()).latest_repair_outcome).toEqual(
      exhausted.latest_repair_outcome,
    );
    const replayCommand = {
      command: "replay",
      connection_id: connection!,
      receipt_id: receipt.id,
      request_id: replay,
    } as const;
    await reloaded.run(replayCommand);
    const repeated = await reloaded.run(replayCommand);
    expect(repeated.receipts[0]).toMatchObject({
      attempt_count: 2,
      fixture_sha256: receipt.fixture_sha256,
      lookup_trace: receipt.lookup_trace,
      event_count: 1,
      duplicate_count: 1,
    });
    expect(repeated.report).toMatchObject(unchanged);
    await expect(
      reloaded.run({ ...input, repair_fixture_id: "welcome-recovery" }),
    ).rejects.toThrow("another review");

    const recovered = await reloaded.run({
      ...input,
      request_id: crypto.randomUUID(),
      repair_fixture_id: "welcome-recovery",
    });
    expect(recovered.report).toMatchObject({
      eligible_count: 3,
      enrolled_count: 2,
    });
    expect(
      recovered.receipts.find((item) => item.id === signup)?.repairable,
    ).toBe(false);
    expect(
      recovered.receipts.filter((item) => item.parent_receipt_id === signup),
    ).toHaveLength(2);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("keeps older deliveries repairable and rejects a review opened before a reconnect", async () => {
    const repo = createDemoWelcomeSequenceRepository(() => baseline);
    const { connection_id: connection } = await repo.run({
      command: "connect",
    });
    await repo.run({ command: "configure", ...pair });
    const oldest = await repo.run(testSignup(connection!));
    for (let index = 0; index < 20; index += 1) {
      await repo.run({
        ...testSignup(connection!),
        request_id: crypto.randomUUID(),
      });
    }
    const newest = await repo.get();
    expect(newest.receipts).toHaveLength(20);
    const cursor = newest.next_receipt_cursor!;
    const oldPage = await repo.get(cursor);
    expect(oldPage.receipts).toHaveLength(2);
    expect(oldPage.receipts[0]).toMatchObject({
      id: oldest.receipts[0].id,
      repairable: true,
    });
    const replayed = await repo.run(
      { command: "replay", receipt_id: signup, request_id: replay },
      cursor,
    );
    expect(replayed.receipts[0]).toMatchObject({
      id: signup,
      attempt_count: 2,
      repairable: true,
    });
    const repair = {
      ...approve(connection!),
      repair_receipt_id: signup,
      evidence_digest: repairEvidence.evidence_digest,
    };
    const repaired = await repo.run(repair);
    expect(repaired.report?.enrolled_count).toBe(2);
    expect(
      (await repo.get(cursor)).latest_repair_outcome?.after.enrolled_count,
    ).toBe(2);

    await repo.run({ command: "disconnect" });
    const { connection_id: reconnected } = await repo.run({
      command: "connect",
    });
    await repo.run({ command: "configure", ...pair });
    expect(reconnected).not.toEqual(connection);
    await expect(repo.run(repair)).rejects.toThrow(
      "The sample account has changed",
    );
    await expect(repo.get(cursor)).rejects.toThrow("Delivery history changed");
  });
});
