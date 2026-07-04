import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PortfolioReuseLab from "@/components/growth/PortfolioReuseLab";

describe("portfolio reuse lab", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("simulates retention and monetization with visible event traces and no egress", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    render(<PortfolioReuseLab />);

    fireEvent.click(
      screen.getByRole("button", { name: /simulate reactivation/i }),
    );
    expect(await screen.findByText("creator_reactivated")).toBeVisible();
    expect(screen.getByText("insufficient evidence")).toBeVisible();

    fireEvent.click(
      screen.getByRole("button", { name: /preview creator pro/i }),
    );
    expect(await screen.findByText("billing_plan_viewed")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /simulate upgrade/i }));
    expect(await screen.findByText("billing_upgrade_completed")).toBeVisible();
    expect(
      screen.getAllByText(/external_requests: false/i).length,
    ).toBeGreaterThan(0);
  });
});
