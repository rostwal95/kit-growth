import "fake-indexeddb/auto";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GrowthCommandCenter from "@/components/growth/GrowthCommandCenter";
import { closeDemoStore } from "@/lib/demo/store";

describe("Growth Command Center", () => {
  afterEach(async () => {
    cleanup();
    vi.unstubAllEnvs();
    await closeDemoStore();
    indexedDB.deleteDatabase("kit-builders-demo");
  });

  it("connects a scenario, traceable metric, opportunity, and honest readout", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    render(<GrowthCommandCenter />);

    expect(
      await screen.findByRole("heading", { name: "Growth Command Center" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Growing creator" }),
    ).toBeVisible();
    expect(screen.getByText("64.0%")).toBeVisible();
    expect(
      await screen.findByRole("link", { name: "Draft your next broadcast" }),
    ).toHaveAttribute("href", "/send/broadcasts/new");
    expect(
      screen.getByRole("heading", {
        name: /turn activation into a first audience send/i,
      }),
    ).toBeVisible();
    expect(screen.getByText("activation.capture_published_24h")).toBeVisible();
    expect(screen.getByText("insufficient evidence")).toBeVisible();
  });

  it("recalculates scenario and range filters consistently", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    render(<GrowthCommandCenter />);
    await screen.findByRole("heading", { name: "Growth Command Center" });

    fireEvent.keyDown(screen.getByLabelText("Creator scenario"), {
      key: "Enter",
    });
    fireEvent.click(await screen.findByRole("option", { name: "New creator" }));
    expect(
      await screen.findByRole("heading", { name: "New creator" }),
    ).toBeVisible();
    expect(screen.getByText("21.0%")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Set up your first capture" }),
    ).toHaveAttribute("href", "/grow/new");

    fireEvent.keyDown(screen.getByLabelText("Analysis window"), {
      key: "Enter",
    });
    fireEvent.click(await screen.findByRole("option", { name: "7 days" }));
    await waitFor(() => expect(screen.getByText("30 eligible")).toBeVisible());

    fireEvent.keyDown(screen.getByLabelText("Creator scenario"), {
      key: "Enter",
    });
    fireEvent.click(
      await screen.findByRole("option", { name: "At-risk creator" }),
    );
    expect(
      await screen.findByRole("link", { name: "Review inactive subscribers" }),
    ).toHaveAttribute("href", "/grow/subscribers?view=inactive");
  });

  it("makes stale evidence impossible to miss", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    render(<GrowthCommandCenter forcedState="stale" />);

    expect(
      await screen.findByText(/older than its freshness target/i),
    ).toBeVisible();
  });
});
