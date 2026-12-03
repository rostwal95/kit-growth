import "fake-indexeddb/auto";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ActivationChecklist from "@/components/experiments/ActivationChecklist";
import { closeDemoStore } from "@/lib/demo/store";
import { createDemoSeed } from "@/lib/demo/seed";

describe("activation checklist treatment", () => {
  afterEach(async () => {
    cleanup();
    vi.unstubAllEnvs();
    await closeDemoStore();
    indexedDB.deleteDatabase("kit-builders-demo");
  });

  it("renders the assigned treatment and its honest early readout", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    render(<ActivationChecklist dashboard={createDemoSeed().dashboard} />);

    expect(
      await screen.findByRole("heading", {
        name: /turn a good idea into a measurable audience moment/i,
      }),
    ).toBeVisible();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
    expect(screen.getByRole("link", { name: /view growth evidence/i })).toHaveAttribute(
      "href",
      "/dashboard/insights",
    );
    await waitFor(() =>
      expect(screen.getByText(/early readout: insufficient evidence/i)).toBeVisible(),
    );
  });
});
