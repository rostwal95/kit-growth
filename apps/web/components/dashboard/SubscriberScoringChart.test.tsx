import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import SubscriberScoringChart from "@/components/dashboard/SubscriberScoringChart";

describe("SubscriberScoringChart", () => {
  afterEach(cleanup);

  it("renders fixed-size, keyboard-readable score points", () => {
    const { container } = render(
      <SubscriberScoringChart
        scores={{ "1": 286, "2": 514, "3": 1088, "4": 1394, "5": 1004 }}
      />,
    );

    const point = screen.getByRole("button", {
      name: "Score 4: 1,394 subscribers",
    });
    expect(point).toHaveClass("h-3", "w-3");
    expect(
      container
        .querySelector('svg[preserveAspectRatio="none"]')
        ?.querySelectorAll("circle"),
    ).toHaveLength(0);

    fireEvent.focus(point);
    expect(screen.getByText("Score 4: 1,394 subscribers")).toBeVisible();
  });

  it("shows an honest empty state when no scores exist", () => {
    render(<SubscriberScoringChart scores={{}} />);

    expect(screen.getByText("No engagement data yet.")).toBeVisible();
  });
});
