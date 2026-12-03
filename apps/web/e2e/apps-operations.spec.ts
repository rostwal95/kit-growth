import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const appsPath = "/automations/integrations";
const displayedDuration = /\d[\d.,]*\s*(?:ms|s|sec|seconds?)\b/;
const workflows = [
  {
    id: "welcome-sequence-health",
    name: "Welcome Sequence Health",
    connect: "Connect sample account",
    source: { label: "Signup form", value: "101" },
    destination: { label: "Welcome sequence", value: "201" },
    coverage: "welcome-enrollment",
    sample: "Simulate test signup",
    review: "Review repair for this signup",
    replay: "Replay repaired enrollment delivery",
  },
  {
    id: "purchase-to-tag-health",
    name: "Purchase-to-Tag Health",
    connect: "Connect sample checkout",
    source: { label: "Checkout product", value: "401" },
    destination: { label: "Buyer tag", value: "301" },
    coverage: "purchase-tag-coverage",
    sample: "Simulate test purchase",
    review: "Review repair for this purchase",
    replay: "Replay repaired buyer-tag delivery",
  },
] as const;

test("keeps Apps operations alerts and timings tied to each workflow through repair and replay @a11y", async ({
  page,
  baseURL,
}) => {
  test.slow();
  const apiMode = process.env.E2E_RUNTIME === "api";
  const allowedOrigins = new Set([new URL(baseURL!).origin]);
  if (apiMode) {
    allowedOrigins.add(
      new URL(process.env.E2E_API_URL ?? "http://127.0.0.1:3001").origin,
    );
  }
  const unwantedRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      !allowedOrigins.has(url.origin) ||
      url.pathname.startsWith("/api/drafts")
    ) {
      unwantedRequests.push(url.href);
    }
  });

  if (apiMode) {
    await page.goto("/signup");
    await page.getByRole("tab", { name: "Create account" }).click();
    await page
      .getByLabel("Name", { exact: true })
      .fill("Apps operations reviewer");
    await page
      .getByLabel("Email", { exact: true })
      .fill(`apps-ops-${randomUUID()}@example.test`);
    await page
      .getByLabel("Password", { exact: true })
      .fill("operations-rehearsal-test");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Get started" }).click();
    await expect(page).toHaveURL(/\/onboarding$/, { timeout: 20_000 });
  }

  const nav = page.getByRole("navigation", { name: "Integration health apps" });
  const openApp = (name: string) =>
    nav.getByRole("link", { name, exact: true }).press("Enter");
  const operationsHeading = page.getByRole("heading", {
    name: "Apps operations",
    exact: true,
  });
  const openOperations = async () => {
    await openApp("Operations");
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === appsPath &&
        url.searchParams.get("app") === "operations",
    );
    await expect(operationsHeading).toBeVisible();
  };
  const row = (id: string) => page.getByTestId(`operations-${id}`);
  const alert = (id: string) => row(id).getByTestId("handoff-alert");
  const expectAlert = (id: string, text: string) =>
    expect(alert(id).getByText(text, { exact: true })).toBeVisible();
  const noAlerts = "No sample handoff alerts";

  await page.goto(appsPath);
  await openOperations();
  for (const workflow of workflows) {
    await expectAlert(workflow.id, noAlerts);
  }

  for (const [index, workflow] of workflows.entries()) {
    await test.step(`Open and clear the ${workflow.name} alert`, async () => {
      const other = workflows[index === 0 ? 1 : 0];
      const otherAlert = index === 0 ? noAlerts : "Cleared";
      const health = page.locator(`#${workflow.id}`);
      const coverage = health.getByTestId(workflow.coverage);
      const metrics = row(workflow.id);
      const recoveryTime = metrics.getByTestId("recovery-time");
      const reviewTime = metrics.getByTestId("review-time");
      const review = health.getByRole("button", { name: workflow.review });
      const approve = health.getByRole("button", {
        name: "Approve and replay delivery",
      });

      await openApp(workflow.name);
      await health
        .getByRole("button", { name: workflow.connect })
        .press("Enter");
      await health
        .getByLabel(workflow.source.label)
        .selectOption(workflow.source.value);
      await health
        .getByLabel(workflow.destination.label)
        .selectOption(workflow.destination.value);
      await health
        .getByRole("button", { name: "Start monitoring" })
        .press("Enter");
      await expect(coverage).toHaveText("1 of 2 · 50%", { timeout: 20_000 });
      await health
        .getByRole("button", { name: workflow.sample })
        .press("Enter");
      await expect(coverage).toHaveText("1 of 3 · 33.3%", { timeout: 20_000 });

      await openOperations();
      await expectAlert(workflow.id, "Open");
      await expectAlert(other.id, otherAlert);
      await expect(metrics.getByTestId("delivery-success")).toContainText(
        "100%",
      );
      await expect(metrics.getByTestId("queue-p95")).toContainText(
        apiMode ? displayedDuration : "No worker queue",
      );
      await expect(recoveryTime).not.toContainText(displayedDuration);
      await expect(reviewTime).not.toContainText(displayedDuration);

      if (workflow.id === "welcome-sequence-health") {
        await openApp(workflow.name);
        await review.press("Enter");
        await health
          .getByLabel("Rate-limit scenario")
          .selectOption("welcome-exhausted");
        await approve.press("Enter");
        await expect(health.getByTestId("welcome-repair-trace")).toContainText(
          "HTTP 429 at 180 s",
          { timeout: 20_000 },
        );
        await openOperations();
        await expectAlert(workflow.id, "Open");
        await expect(recoveryTime).not.toContainText(displayedDuration);
        await expect(reviewTime).toContainText(displayedDuration);
      } else {
        const scan = await new AxeBuilder({ page })
          .include('[data-testid^="operations-"]')
          .analyze();
        expect(
          scan.violations.filter(
            ({ impact }) => impact === "serious" || impact === "critical",
          ),
        ).toEqual([]);
      }

      await openApp(workflow.name);
      await review.press("Enter");
      await expect(
        health.getByRole("heading", { name: "Proposed patch" }),
      ).toBeFocused();
      await approve.press("Enter");
      await expect(coverage).toHaveText("2 of 3 · 66.7%", { timeout: 20_000 });

      await openOperations();
      await expectAlert(workflow.id, "Cleared");
      await expectAlert(other.id, otherAlert);
      await expect(recoveryTime).toContainText(displayedDuration);
      await expect(reviewTime).toContainText(displayedDuration);
      const recordedRecoveryTime = await recoveryTime.innerText();
      const recordedReviewTime = await reviewTime.innerText();

      await page.reload();
      await expectAlert(workflow.id, "Cleared");
      await expect(recoveryTime).toHaveText(recordedRecoveryTime);
      await expect(reviewTime).toHaveText(recordedReviewTime);

      await openApp(workflow.name);
      await health
        .getByText("Delivery history", { exact: true })
        .press("Enter");
      await health
        .getByRole("button", { name: workflow.replay })
        .press("Enter");
      await expect(health.getByText(/2 duplicates skipped/)).toBeVisible({
        timeout: 20_000,
      });
      await openOperations();
      await expectAlert(workflow.id, "Cleared");
      await expectAlert(other.id, otherAlert);
      await expect(recoveryTime).toHaveText(recordedRecoveryTime);
      await expect(reviewTime).toHaveText(recordedReviewTime);
    });
  }

  expect(unwantedRequests).toEqual([]);
});
