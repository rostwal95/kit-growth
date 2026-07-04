import "fake-indexeddb/auto";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CreatorProfileEditor from "@/components/profile/CreatorProfileEditor";
import { closeDemoStore, resetDemoState } from "@/lib/demo/store";

describe("CreatorProfileEditor", () => {
  beforeEach(async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    await resetDemoState();
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await closeDemoStore();
    indexedDB.deleteDatabase("kit-builders-demo");
  });

  it("loads seeded profile data without fetch and keeps editor controls usable", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<CreatorProfileEditor />);

    expect(
      await screen.findByRole("heading", { name: "The Sunday Dispatch" }),
    ).toBeVisible();
    expect(
      screen.getByText(/practical systems and field notes/i),
    ).toBeVisible();
    expect(fetchSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Custom Pages" }));
    expect(
      screen.getByRole("button", { name: "Add custom page" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Add custom page" }));
    expect(screen.getByText("Custom page 2")).toBeVisible();

    fireEvent.click(
      screen.getByRole("button", { name: "Back to profile settings" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Publish" })).toBeEnabled(),
    );
  });
});
