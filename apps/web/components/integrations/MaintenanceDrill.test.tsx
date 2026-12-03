import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import MaintenanceDrill from "@/components/integrations/MaintenanceDrill";
import evidence from "@/lib/demo/maintenance/kitRateLimitRecordedRun.json";

afterEach(cleanup);

const targetReceiptId = "original-signup";

it("binds approval to the reviewed receipt and independent repair evidence", async () => {
  const onRecover = vi.fn().mockResolvedValue(undefined);
  const view = render(
    <MaintenanceDrill
      targetReceiptId={targetReceiptId}
      onRecover={onRecover}
    />,
  );
  expect(screen.getByText("3 cases failed")).toBeVisible();
  expect(screen.getByText("3 cases passed")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Approve and replay delivery" }),
  ).not.toBeInTheDocument();

  fireEvent.click(
    screen.getByRole("button", { name: "Review repair for this signup" }),
  );
  const sourceDiff = screen.getByLabelText("Proposed Rails source change");
  expect(sourceDiff).toHaveTextContent("RATE_LIMIT_BASE_DELAY = 60");
  expect(sourceDiff.closest("details")).not.toHaveAttribute("open");
  fireEvent.click(screen.getByRole("button", { name: "Decline patch" }));
  expect(onRecover).not.toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: "Review repair for this signup" }),
  ).toHaveFocus();

  fireEvent.click(
    screen.getByRole("button", { name: "Review repair for this signup" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Approve and replay delivery" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Review approved" }),
  ).toHaveFocus();
  expect(onRecover).toHaveBeenCalledExactlyOnceWith(
    targetReceiptId,
    evidence.evidence_digest,
    "welcome-recovery",
    expect.any(Number),
  );
  view.rerender(
    <MaintenanceDrill
      targetReceiptId={null}
      outcomeId="welcome-repair-outcome"
      onRecover={onRecover}
    />,
  );
  expect(
    screen.getByRole("link", { name: "View replay result" }),
  ).toHaveAttribute("href", "#welcome-repair-outcome");
  expect(screen.queryByText(/Run a sample signup/)).not.toBeInTheDocument();
});

it("disables approval when the reviewed delivery changes", () => {
  const onRecover = vi.fn().mockResolvedValue(undefined);
  const view = render(
    <MaintenanceDrill
      targetReceiptId={targetReceiptId}
      onRecover={onRecover}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Review repair for this signup" }),
  );
  view.rerender(
    <MaintenanceDrill targetReceiptId="replacement" onRecover={onRecover} />,
  );
  expect(
    screen.getByRole("button", { name: "Approve and replay delivery" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Close review" }));
  expect(
    screen.queryByRole("heading", { name: "Patch declined" }),
  ).not.toBeInTheDocument();
});
