import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import KitFixtureExplorer from "@/components/integrations/KitFixtureExplorer";

describe("Kit fixture explorer", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("offers creator-facing simulated apps and keeps fixture details offline", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<KitFixtureExplorer />);

    expect(
      await screen.findByRole("heading", { name: "Apps & integrations" }),
    ).toBeVisible();
    expect(screen.getByText("The Sunday Dispatch")).toBeVisible();

    const stripeCard = screen
      .getByRole("heading", { name: "Stripe" })
      .closest("article");
    expect(stripeCard).not.toBeNull();
    fireEvent.click(
      within(stripeCard!).getByRole("button", { name: "Connect in demo" }),
    );
    expect(within(stripeCard!).getByText("Connected")).toBeVisible();
    expect(fetchSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Developer fixture details"));
    expect(screen.getByText("Creator growth checklist")).toBeVisible();
    expect(screen.getByText("external_requests: false")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(await screen.findByText("Archived workshop")).toBeVisible();
    expect(screen.getByRole("button", { name: /previous/i })).toBeEnabled();

    fetchSpy.mockRestore();
  });
});
