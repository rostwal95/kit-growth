import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDemoStore, resetDemoState } from "@/lib/demo/store";
import { createBrowserAppServices } from "@/lib/services/browser";

describe("demo creator profile repository", () => {
  beforeEach(async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    await resetDemoState();
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await closeDemoStore();
    indexedDB.deleteDatabase("kit-builders-demo");
  });

  it("loads and updates the seeded profile without network access", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const repository = createBrowserAppServices().creatorProfile;

    await expect(repository.get()).resolves.toMatchObject({
      handle: "sunday-dispatch",
      name: "The Sunday Dispatch",
      profile: expect.objectContaining({
        displayName: "The Sunday Dispatch",
      }),
    });

    await repository.update({
      displayName: "The Field Notes Dispatch",
      bio: "A local demo update.",
    });

    await expect(repository.get()).resolves.toMatchObject({
      profile: expect.objectContaining({
        displayName: "The Field Notes Dispatch",
        bio: "A local demo update.",
      }),
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns useful deterministic profile reports for any selected range", async () => {
    const report = await createBrowserAppServices().creatorProfile.getReport({
      start: "2026-06-05",
      end: "2026-07-04",
    });

    expect(report).toMatchObject({
      range: {
        start: "2026-06-05",
        end: "2026-07-04",
        days: 30,
      },
      totals: {
        views: 1_284,
        subscribers: 96,
      },
      conversion_rate: 0.0748,
    });
  });
});
