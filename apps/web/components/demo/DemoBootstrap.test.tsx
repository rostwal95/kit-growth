import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DemoBootstrap from "@/components/demo/DemoBootstrap";

const mocks = vi.hoisted(() => ({
  getState: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("@/lib/services/browser", () => ({
  createBrowserAppServices: () => ({
    demoSession: { getState: mocks.getState },
  }),
}));

describe("DemoBootstrap", () => {
  afterEach(() => {
    cleanup();
    mocks.getState.mockReset();
    mocks.replace.mockReset();
    vi.useRealTimers();
  });

  it("continues to the dashboard when browser storage never resolves", async () => {
    vi.useFakeTimers();
    mocks.getState.mockReturnValue(new Promise(() => undefined));
    render(<DemoBootstrap />);

    expect(screen.getByText(/loading deterministic/i)).toBeVisible();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });

    expect(mocks.replace).toHaveBeenCalledWith("/dashboard");
    expect(screen.getByText(/fresh in-memory demo/i)).toBeVisible();
  });
});
