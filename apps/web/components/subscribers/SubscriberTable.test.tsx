import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SubscriberTable from "@/components/subscribers/SubscriberTable";
import type { SubscriberRepository } from "@/lib/services/contracts";

const subscriber = {
  id: "subscriber-1",
  workspace_id: "demo-workspace",
  email: "maya@example.test",
  name: "Maya Chen",
  status: "active",
  open_rate: 0.48,
  click_rate: 0.08,
  created_at: "2026-07-03T12:00:00.000Z",
  updated_at: "2026-07-03T12:00:00.000Z",
};

const createRepository = (): SubscriberRepository => ({
  get: vi.fn().mockResolvedValue(subscriber),
  list: vi.fn().mockResolvedValue({
    data: [subscriber],
    meta: { total: 1, page: 1, per_page: 10 },
  }),
  getAnalytics: vi.fn(),
  getTags: vi.fn().mockResolvedValue([]),
  getSegments: vi.fn().mockResolvedValue([]),
  getEmailHistory: vi.fn().mockResolvedValue([]),
  getPurchases: vi.fn().mockResolvedValue([]),
  create: vi.fn(),
  importCsv: vi.fn(),
  bulk: vi.fn(),
  exportCsv: vi.fn(),
});

describe("SubscriberTable", () => {
  afterEach(cleanup);

  it("loads browser-service data and applies search input", async () => {
    const repository = createRepository();
    render(<SubscriberTable repository={repository} />);

    expect(await screen.findByText("maya@example.test")).toBeVisible();
    expect(repository.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, perPage: 10 }),
    );

    fireEvent.change(screen.getByPlaceholderText("Search subscribers..."), {
      target: { value: "maya" },
    });
    await waitFor(() =>
      expect(repository.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ query: "maya" }),
      ),
    );
  });
});
