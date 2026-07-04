import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDemoStore, resetDemoState } from "@/lib/demo/store";
import { createBrowserAppServices } from "@/lib/services/browser";

describe("demo subscriber repository", () => {
  beforeEach(async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    await resetDemoState();
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await closeDemoStore();
    indexedDB.deleteDatabase("kit-builders-demo");
  });

  it("serves paginated subscribers without network access", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const repository = createBrowserAppServices().subscribers;

    const firstPage = await repository.list({ page: 1, perPage: 10 });
    const secondPage = await repository.list({ page: 2, perPage: 10 });

    expect(firstPage.meta.total).toBe(4_286);
    expect(firstPage.data).toHaveLength(10);
    expect(secondPage.data[0].id).not.toBe(firstPage.data[0].id);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("creates, searches, updates, and deletes browser-local subscribers", async () => {
    const repository = createBrowserAppServices().subscribers;
    const created = await repository.create({
      email: "new.creator@example.test",
      name: "New Creator",
    });

    const search = await repository.list({ query: "new.creator" });
    expect(search.meta.total).toBe(1);
    expect(search.data[0]).toMatchObject({
      id: created.id,
      status: "active",
    });

    await repository.bulk({
      action: "unsubscribe",
      subscriberIds: [created.id],
    });
    await expect(
      repository.list({ query: "new.creator" }),
    ).resolves.toMatchObject({
      data: [expect.objectContaining({ status: "unsubscribed" })],
    });

    await repository.bulk({ action: "delete", subscriberIds: [created.id] });
    await expect(
      repository.list({ query: "new.creator" }),
    ).resolves.toMatchObject({
      meta: expect.objectContaining({ total: 0 }),
    });

    const state = await createBrowserAppServices().demoSession!.getState();
    expect(state.dashboard.subscribers.total).toBe(4_286);
    expect(state.subscriberAnalytics.totals.total_subscribers).toBe(4_286);
  });

  it("returns deterministic analytics for the selected range", async () => {
    const repository = createBrowserAppServices().subscribers;
    const analytics = await repository.getAnalytics({
      start: "2026-06-27",
      end: "2026-07-03",
    });

    expect(analytics.range.days).toBe(7);
    expect(analytics.totals.total_subscribers).toBe(4_286);
    expect(analytics.series).toHaveLength(7);
  });

  it("loads a complete subscriber profile without API requests", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const repository = createBrowserAppServices().subscribers;
    const subscriber = await repository.get("demo-subscriber-4");

    const [tags, segments, emailHistory, purchases] = await Promise.all([
      repository.getTags(subscriber.id),
      repository.getSegments(subscriber.id),
      repository.getEmailHistory(subscriber.id),
      repository.getPurchases(subscriber.id),
    ]);

    expect(tags.length).toBeGreaterThan(0);
    expect(segments).toContainEqual(expect.objectContaining({ member: true }));
    expect(emailHistory.length).toBeGreaterThan(0);
    expect(purchases).toContainEqual(
      expect.objectContaining({ product_name: "Creator Systems Workbook" }),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
