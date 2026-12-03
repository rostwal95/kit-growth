import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDemoStore, resetDemoState } from "@/lib/demo/store";
import { createBrowserAppServices } from "@/lib/services/browser";

const future = new Date("2026-12-03T12:00:00.000Z").toISOString();
const draft = {
  name: "Audience schedule",
  subject: "An approved subject",
  document: { type: "doc", content: [{ type: "paragraph" }] },
};

describe("browser-local broadcast approvals", () => {
  beforeEach(async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    vi.setSystemTime(new Date("2026-12-02T12:00:00.000Z"));
    await resetDemoState();
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await closeDemoStore();
  });

  it("persists an approved schedule and rechecks consent for its original recipients", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const services = createBrowserAppServices();
    const broadcast = await services.broadcasts.create(draft);
    const optedOut = await services.subscribers.create({
      email: "leaving@target.example.test",
    });
    await services.subscribers.create({
      email: "remaining@target.example.test",
    });
    const audience = await services.audienceOrganization.createSegment({
      name: "Scheduled readers",
      rules: {
        op: "and",
        children: [
          { field: "email", op: "ends_with", value: "@target.example.test" },
        ],
      },
    });
    const selection = { type: "segment" as const, id: audience.id };
    const review = await services.broadcasts.review(broadcast.id, selection);
    const request = {
      audience: selection,
      reviewRevision: review.revision,
      scheduledFor: future,
      idempotencyKey: "audience-schedule",
    };
    const approval = await services.broadcasts.send(broadcast.id, request);
    expect(approval.data).toMatchObject({
      scheduled_for: future,
      total_recipients: 2,
    });

    await closeDemoStore();
    await expect(services.broadcasts.get(broadcast.id)).resolves.toMatchObject({
      status: "scheduled",
      scheduled_for: future,
      audience: { id: audience.id, label: "Segment: Scheduled readers" },
      metrics: { sent_count: 0 },
    });
    await expect(
      services.broadcasts.update(broadcast.id, {
        subject: "Changed after review",
      }),
    ).rejects.toThrow("Cancel the schedule");
    await services.subscribers.bulk({
      action: "unsubscribe",
      subscriberIds: [optedOut.id],
    });
    await services.subscribers.create({
      email: "joined-late@target.example.test",
    });

    vi.setSystemTime(new Date("2026-12-03T12:01:00.000Z"));
    await expect(services.broadcasts.get(broadcast.id)).resolves.toMatchObject({
      status: "sent",
      subject: draft.subject,
      document: draft.document,
      rendered_html: review.html,
      metrics: { sent_count: 1 },
    });
    await expect(
      services.broadcasts.send(broadcast.id, request),
    ).resolves.toEqual(approval);
    await expect(services.broadcasts.getLatestPerformance()).resolves.toMatchObject({
      id: broadcast.id,
      delivered: 1,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("requires approval for scheduling and keeps cancelled batches from sending", async () => {
    const { broadcasts } = createBrowserAppServices();
    const broadcast = await broadcasts.create(draft);
    const audience = { type: "all_active" as const };
    const review = await broadcasts.review(broadcast.id, audience);
    await expect(
      broadcasts.update(broadcast.id, {
        status: "scheduled",
        scheduled_for: future,
      }),
    ).rejects.toThrow("approval action");
    await expect(
      broadcasts.send(broadcast.id, {
        audience,
        reviewRevision: review.revision,
        scheduledFor: "2025-01-01T09:00:00Z",
      }),
    ).rejects.toThrow("future send time");
    await broadcasts.send(broadcast.id, {
      audience,
      reviewRevision: review.revision,
      scheduledFor: future,
    });
    await broadcasts.update(broadcast.id, {
      status: "draft",
      scheduled_for: null,
    });

    vi.setSystemTime(new Date("2026-12-03T12:01:00.000Z"));
    await expect(broadcasts.get(broadcast.id)).resolves.toMatchObject({
      status: "draft",
      scheduled_for: null,
      sent_at: null,
      subject: draft.subject,
    });
  });

  it("requires a fresh review after edits or a same-sized change to the audience", async () => {
    const { broadcasts, subscribers } = createBrowserAppServices();
    const broadcast = await broadcasts.create(draft);
    const audience = { type: "all_active" as const };
    const leaving = await subscribers.create({ email: "leaving@example.test" });
    const initial = await broadcasts.review(broadcast.id, audience);
    await expect(broadcasts.send(broadcast.id, { audience, reviewRevision: "" })).rejects.toThrow("Review the broadcast");

    await broadcasts.update(broadcast.id, { subject: "Edited subject" });
    await expect(broadcasts.send(broadcast.id, { audience, reviewRevision: initial.revision })).rejects.toThrow("changed");
    const edited = await broadcasts.review(broadcast.id, audience);
    expect(edited.subject).toBe("Edited subject");

    await subscribers.bulk({ action: "unsubscribe", subscriberIds: [leaving.id] });
    await subscribers.create({ email: "replacement@example.test" });
    await expect(broadcasts.send(broadcast.id, { audience, reviewRevision: edited.revision })).rejects.toThrow("changed");
    const current = await broadcasts.review(broadcast.id, audience);
    expect(current.recipient_count).toBe(edited.recipient_count);
    await broadcasts.send(broadcast.id, { audience, reviewRevision: current.revision });
    await expect(broadcasts.get(broadcast.id)).resolves.toMatchObject({ status: "sent", rendered_html: current.html });
  });
});
