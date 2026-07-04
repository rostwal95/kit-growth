import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import BroadcastsClient from "@/components/send/broadcasts/BroadcastsClient";
import {
  DEMO_BROADCASTS,
  DEMO_BROADCAST_SUMMARY,
  DEMO_LATEST_BROADCAST_PERFORMANCE,
} from "@/lib/demo/broadcasts";

describe("BroadcastsClient", () => {
  afterEach(cleanup);

  it("shows the deterministic demo broadcasts and filters by subject", () => {
    render(
      <BroadcastsClient
        broadcasts={DEMO_BROADCASTS}
        activeTab="All"
        summary={DEMO_BROADCAST_SUMMARY}
        performance={DEMO_LATEST_BROADCAST_PERFORMANCE}
      />,
    );

    expect(
      screen.getAllByText("The small systems that compound").length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText("What 100 creator interviews taught us"),
    ).toBeVisible();

    fireEvent.change(
      screen.getByRole("textbox", { name: "Search broadcasts" }),
      {
        target: { value: "1,000 readers" },
      },
    );

    expect(
      screen.getByText("A practical guide to your first 1,000 readers"),
    ).toBeVisible();
    expect(
      screen.queryByText("What 100 creator interviews taught us"),
    ).toBeNull();
  });

  it("maps Kit's Published tab to sent broadcasts", () => {
    render(
      <BroadcastsClient
        broadcasts={DEMO_BROADCASTS}
        activeTab="Published"
        summary={DEMO_BROADCAST_SUMMARY}
        performance={DEMO_LATEST_BROADCAST_PERFORMANCE}
      />,
    );

    expect(screen.getAllByText("Published")).toHaveLength(3);
  });
});
