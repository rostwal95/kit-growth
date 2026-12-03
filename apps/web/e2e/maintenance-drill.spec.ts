import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import repairEvidence from "../lib/demo/maintenance/kitRateLimitRecordedRun.json" with { type: "json" };

test("@a11y walks a reviewer through persistent throttling and approved enrollment recovery", async ({
  baseURL,
  page,
}) => {
  test.slow();
  const apiMode = process.env.E2E_RUNTIME === "api";
  const allowedOrigins = new Set([new URL(baseURL!).origin]);
  if (apiMode) {
    allowedOrigins.add(
      new URL(process.env.E2E_API_URL ?? "http://127.0.0.1:3001").origin,
    );
    await page.goto("/signup");
    await page.getByRole("tab", { name: "Create account" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Repair rehearsal");
    await page
      .getByLabel("Email", { exact: true })
      .fill(`${randomUUID()}@example.test`);
    await page
      .getByLabel("Password", { exact: true })
      .fill("repair-rehearsal-test");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Get started" }).click();
    await expect(page).toHaveURL(/\/onboarding$/, { timeout: 20_000 });
  }

  const external: string[] = [];
  page.on("request", (request) => {
    if (!allowedOrigins.has(new URL(request.url()).origin))
      external.push(request.url());
  });

  if (apiMode) {
    await page.goto(
      "/automations/integrations?app=welcome-sequence-health#reviewer-walkthrough",
    );
  } else {
    await page.goto("/");
    await page
      .getByRole("link", { name: "Start the 90-second walkthrough" })
      .press("Enter");
    await expect(page).toHaveURL(/#reviewer-walkthrough$/);
  }
  const health = page.locator("#welcome-sequence-health");
  await expect(
    health.getByRole("heading", { name: "90-second reviewer walkthrough" }),
  ).toBeVisible();
  const enrollment = health.getByTestId("welcome-enrollment");
  await health.getByRole("button", { name: "Connect sample account" }).click();
  await health.getByLabel("Signup form").selectOption("101");
  await health.getByLabel("Welcome sequence").selectOption("201");
  await health.getByRole("button", { name: "Start monitoring" }).click();
  await expect(enrollment).toHaveText("1 of 2 · 50%", { timeout: 20_000 });

  const drill = page.locator("#maintenance-drill");
  await expect(drill.getByText("3 cases failed")).toBeVisible();
  await expect(drill.getByText("3 cases passed")).toBeVisible();
  await expect(drill.getByText(/Ruby 4\.0\.10/)).toBeVisible();
  const repairSeconds =
    (Date.parse(repairEvidence.repair_finished_at) -
      Date.parse(repairEvidence.repair_started_at)) /
    1_000;
  const duration = new Intl.NumberFormat("en", {
    maximumFractionDigits: 2,
    style: "unit",
    unit: "second",
    unitDisplay: "short",
  }).format(repairSeconds);
  await expect(
    drill.getByText("Recorded repair time", { exact: true }),
  ).toBeVisible();
  await expect(drill.getByText(duration, { exact: true })).toBeVisible();
  const openReview = drill.getByRole("button", {
    name: "Review repair for this signup",
  });
  await expect(openReview).toHaveCount(0);
  await health.getByRole("button", { name: "Simulate test signup" }).click();
  await expect(enrollment).toHaveText("1 of 3 · 33.3%", { timeout: 20_000 });
  await openReview.press("Enter");
  await expect(
    drill.getByRole("heading", { name: "Proposed patch" }),
  ).toBeFocused();
  const diff = drill.getByText("View source diff", { exact: true });
  const patch = drill.getByRole("region", {
    name: "Proposed Rails source change",
  });
  await expect(patch).toBeHidden();
  await diff.press("Enter");
  await expect(patch).toContainText("RATE_LIMIT_BASE_DELAY = 60");
  await expect(patch).toBeVisible();
  await diff.press("Enter");
  await drill
    .getByText("Independent evaluation evidence", { exact: true })
    .click();
  await expect(
    drill.getByText("Tag-to-automation handoff", { exact: true }),
  ).toBeVisible();
  const audit = await new AxeBuilder({ page })
    .include("#maintenance-drill")
    .analyze();
  expect(
    audit.violations.filter(
      (item) => item.impact === "serious" || item.impact === "critical",
    ),
  ).toEqual([]);

  await drill.getByRole("button", { name: "Decline patch" }).press("Enter");
  await expect(
    drill.getByRole("heading", { name: "Patch declined" }),
  ).toBeVisible();
  await expect(openReview).toBeFocused();
  await expect(enrollment).toHaveText("1 of 3 · 33.3%");

  await openReview.press("Enter");
  await drill
    .getByLabel("Rate-limit scenario")
    .selectOption("welcome-exhausted");
  await drill
    .getByRole("button", { name: "Approve and replay delivery" })
    .press("Enter");
  const trace = health.getByTestId("welcome-repair-trace");
  await expect(trace).toHaveText(
    "HTTP 429 at 0 s → HTTP 429 at 60 s → HTTP 429 at 180 s on the simulated clock.",
    { timeout: 20_000 },
  );
  await expect(health.getByTestId("welcome-repair-outcome")).toHaveText(
    "Before replay: 1 of 3 enrolled. After replay: 1 of 3 enrolled.",
  );
  await expect(enrollment).toHaveText("1 of 3 · 33.3%");
  await page.reload();
  await expect(trace).toContainText("HTTP 429 at 180 s");
  await expect(enrollment).toHaveText("1 of 3 · 33.3%");

  await openReview.press("Enter");
  const terminalSnapshot = apiMode
    ? page.waitForResponse(async (response) => {
        if (
          !new URL(response.url()).pathname.endsWith(
            "/welcome_sequence_health",
          ) ||
          !response.ok()
        )
          return false;
        const { data } = await response.json();
        return (
          data.pending_attempt_id === null &&
          data.latest_repair_outcome?.lookup_trace?.result === "recovered"
        );
      })
    : null;
  await drill
    .getByRole("button", { name: "Approve and replay delivery" })
    .press("Enter");
  if (terminalSnapshot) {
    const { data } = await (await terminalSnapshot).json();
    expect(data.report).toMatchObject({ eligible_count: 3, enrolled_count: 2 });
  }
  await expect(health.getByTestId("welcome-repair-outcome")).toHaveText(
    "Before replay: 1 of 3 enrolled. After replay: 2 of 3 enrolled.",
    { timeout: 20_000 },
  );
  await expect(enrollment).toHaveText("2 of 3 · 66.7%");
  await expect(
    drill.getByRole("heading", { name: "Review approved" }),
  ).toBeVisible();
  await expect(
    drill.getByRole("link", { name: "View replay result" }),
  ).toHaveAttribute("href", "#welcome-repair-outcome");
  await expect(trace).toHaveText(
    "HTTP 429 at 0 s → HTTP 200 at 60 s on the simulated clock.",
  );

  await page.reload();
  await expect(enrollment).toHaveText("2 of 3 · 66.7%");
  await health.getByText("Delivery history", { exact: true }).click();
  await expect(
    health
      .getByText(
        apiMode
          ? /Reviewed by workspace user/
          : /Reviewed by the demo operator/,
      )
      .first(),
  ).toBeVisible();
  await health
    .getByRole("button", { name: "Replay repaired enrollment delivery" })
    .click();
  await expect(health.getByText(/2 duplicates skipped/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(enrollment).toHaveText("2 of 3 · 66.7%");
  expect(external).toEqual([]);
});
