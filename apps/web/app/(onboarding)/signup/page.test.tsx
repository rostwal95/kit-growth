import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SignupPage from "@/app/(onboarding)/signup/page";
import { api } from "@/lib/api";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

describe("SignupPage in demo runtime", () => {
  afterEach(() => {
    cleanup();
    push.mockReset();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("simulates login without transmitting credentials", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    const login = vi.spyOn(api, "login");
    render(<SignupPage />);

    expect(screen.getByText(/authentication is simulated/i)).toBeVisible();
    fireEvent.change(screen.getByLabelText("Email", { selector: "input" }), {
      target: { value: "creator@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "demo-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"));
    expect(login).not.toHaveBeenCalled();
  });
});
