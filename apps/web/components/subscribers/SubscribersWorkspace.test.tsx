import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SubscribersWorkspace from "@/components/subscribers/SubscribersWorkspace";
import type { Subscriber, SubscriberAnalytics } from "@/lib/api";
import type { SubscriberRepository } from "@/lib/services/contracts";

const subscriber: Subscriber = {
  id: "subscriber-1",
  workspace_id: "demo-workspace",
  email: "maya@example.test",
  name: "Maya Chen",
  status: "active",
  signup_source: "The Sunday Dispatch",
  sent_count: 10,
  open_count: 6,
  click_count: 2,
  open_rate: 0.6,
  click_rate: 0.2,
  created_at: "2026-07-03T12:00:00.000Z",
  updated_at: "2026-07-03T12:00:00.000Z",
};

const analytics: SubscriberAnalytics = {
  range: {
    start: "2026-06-04T00:00:00.000Z",
    end: "2026-07-03T00:00:00.000Z",
    days: 30,
  },
  totals: {
    total_subscribers: 4_286,
    active_subscribers: 3_932,
    unsubscribed_subscribers: 252,
    bounced_subscribers: 102,
    new_subscribers: 538,
    unsubscribes: 84,
    emails_sent: 121_760,
    opens: 55_764,
    clicks: 8_889,
    open_rate: 0.458,
    click_rate: 0.073,
    unsubscribe_rate: 0.0069,
    engaged_subscribers: 3_714,
    customers: 318,
    never_engaged: 286,
    average_engagement_score: 3.62,
    revenue_cents: 248_600,
    purchases: 109,
    refunds: 3,
    refunded_cents: 8_700,
    survey_responses: 48,
    avg_order_value_cents: 2_281,
    revenue_per_subscriber_cents: 58,
    today: {
      new_subscribers: 18,
      unsubscribes: 2,
      revenue_cents: 12_900,
      purchases: 5,
    },
  },
  series: [],
};

const createRepository = (): SubscriberRepository => ({
  get: vi.fn().mockResolvedValue(subscriber),
  list: vi.fn().mockResolvedValue({
    data: [subscriber],
    meta: { total: 1, page: 1, per_page: 10 },
  }),
  getAnalytics: vi.fn().mockResolvedValue(analytics),
  getTags: vi.fn().mockResolvedValue([]),
  getSegments: vi.fn().mockResolvedValue([]),
  getEmailHistory: vi.fn().mockResolvedValue([]),
  getPurchases: vi.fn().mockResolvedValue([]),
  create: vi.fn().mockResolvedValue(subscriber),
  importCsv: vi.fn().mockResolvedValue({ created: 1, updated: 0, invalid: 0 }),
  bulk: vi.fn().mockResolvedValue({ updated: 1, action: "unsubscribe" }),
  exportCsv: vi.fn(),
});

describe("SubscribersWorkspace", () => {
  afterEach(cleanup);

  it("loads the management view and applies a subscriber search", async () => {
    const repository = createRepository();
    render(<SubscribersWorkspace repository={repository} />);

    expect(await screen.findByText("Maya Chen")).toBeVisible();
    expect(screen.getAllByText("4,286")).toHaveLength(2);
    expect(screen.getByText("121,760")).toBeVisible();

    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search subscribers" }),
      { target: { value: "maya" } },
    );

    await waitFor(() =>
      expect(repository.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ query: "maya" }),
      ),
    );
  });

  it("turns report tabs into meaningful repository filters", async () => {
    const repository = createRepository();
    render(<SubscribersWorkspace repository={repository} />);
    await screen.findByText("Maya Chen");

    fireEvent.click(screen.getByRole("tab", { name: "Unsubscribes" }));

    await waitFor(() =>
      expect(repository.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: "unsubscribed" }),
      ),
    );
    expect(
      screen.getByText(/Showing people who have unsubscribed/i),
    ).toBeVisible();
  });

  it("creates a subscriber through the browser service contract", async () => {
    const repository = createRepository();
    render(<SubscribersWorkspace repository={repository} />);
    await screen.findByText("Maya Chen");

    fireEvent.click(screen.getByRole("button", { name: "Add subscriber" }));
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Priya Shah" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "priya@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add subscriber" }));

    await waitFor(() =>
      expect(repository.create).toHaveBeenCalledWith({
        name: "Priya Shah",
        email: "priya@example.test",
      }),
    );
  });

  it("renders an actionable error state when the list cannot load", async () => {
    const repository = createRepository();
    vi.mocked(repository.list).mockRejectedValue(new Error("offline"));
    render(<SubscribersWorkspace repository={repository} />);

    expect(
      await screen.findByText("Subscribers are temporarily unavailable"),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
