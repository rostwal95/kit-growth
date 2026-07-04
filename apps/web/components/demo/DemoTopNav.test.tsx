import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DemoTopNav from "@/components/demo/DemoTopNav";

vi.mock("next/navigation", () => ({
  usePathname: () => "/grow/subscribers",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

describe("DemoTopNav", () => {
  afterEach(cleanup);

  it("uses the category navigation and presents one coherent demo identity", () => {
    render(<DemoTopNav />);

    expect(
      screen.getByRole("navigation", { name: "Product navigation" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: /Grow/i })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: /Send/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /Automate/i })).toBeVisible();
    expect(screen.getByText("Alex Morgan")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Log in" })).toBeNull();
    expect(screen.getByRole("link", { name: "Exit demo" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
