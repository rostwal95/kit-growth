import "fake-indexeddb/auto";
import { openDB } from "idb";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  closeDemoStore,
  getDemoState,
  recordDemoExperimentExposure,
  resetDemoState,
  updateDemoState,
} from "@/lib/demo/store";

describe("demo store", () => {
  afterEach(async () => {
    await closeDemoStore();
    vi.unstubAllGlobals();
    indexedDB.deleteDatabase("kit-builders-demo");
  });

  it("creates a deterministic seeded session", async () => {
    const state = await getDemoState();

    expect(state.scenario).toBe("growing_creator");
    expect(state.dashboard.workspace.id).toBe("demo-workspace");
    expect(state.dashboard.subscribers.total).toBeGreaterThan(0);
    expect(state.subscribers).toHaveLength(4_286);
    expect(state.subscriberAnalytics.series).toHaveLength(30);
  });

  it("can reset to the seed", async () => {
    const state = await resetDemoState();

    expect(state.schemaVersion).toBe(7);
    expect(state.dashboard.workspace.name).toBe("The Sunday Dispatch");
  });

  it("normalizes the old seeded thumbnail without resetting visitor templates", async () => {
    const legacyPoster = "/onboarding/video-preview.png";
    await updateDemoState((state) => ({
      ...state,
      templates: state.templates
        .map((template) => ({ ...template, thumbnail_url: legacyPoster }))
        .concat({
          id: "custom-template",
          type: "form",
          name: "Visitor draft template",
          thumbnail_url: legacyPoster,
          created_at: state.updatedAt,
        }),
    }));

    const state = await getDemoState();
    expect(
      state.templates.find((template) => template.id === "demo-form-inline")
        ?.thumbnail_url,
    ).toBeNull();
    expect(
      state.templates.find((template) => template.id === "custom-template")
        ?.thumbnail_url,
    ).toBe(legacyPoster);
  });

  it("records one idempotent browser-local experiment exposure", async () => {
    const state = await getDemoState();
    const assignmentId = state.activationExperiment.assignment?.id;
    expect(assignmentId).toBeTruthy();

    const first = await recordDemoExperimentExposure(assignmentId!);
    const replay = await recordDemoExperimentExposure(assignmentId!);
    const stored = await getDemoState();

    expect(first.recorded).toBe(true);
    expect(replay.recorded).toBe(false);
    expect(stored.activationExperiment.assignment?.exposed_at).toBe(
      "2026-07-03T12:00:00.000Z",
    );
  });

  it("migrates record data without requiring a database version upgrade", async () => {
    const oldConnection = await openDB("kit-builders-demo", 2, {
      upgrade(database) {
        database.createObjectStore("session");
      },
    });
    await oldConnection.put("session", { schemaVersion: 2 }, "current");

    const state = await getDemoState();

    expect(state.schemaVersion).toBe(7);
    expect(state.subscribers).toHaveLength(4_286);
    oldConnection.close();
  });

  it("falls back to memory when IndexedDB is unavailable", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        throw new Error("IndexedDB unavailable");
      },
    });

    const state = await getDemoState();
    const replay = await getDemoState();

    expect(state.dashboard.workspace.id).toBe("demo-workspace");
    expect(replay).toBe(state);
  });
});
