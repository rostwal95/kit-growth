import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const appsPath = "/automations/integrations";
const welcomePath = `${appsPath}?app=welcome-sequence-health`;
const recoveredTrace = "HTTP 429 at 0 s → HTTP 429 at 60 s → HTTP 200 at 180 s";

test("repairs and safely replays a missed buyer tag without changing Welcome Sequence Health @a11y", async ({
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
    await page.getByLabel("Name", { exact: true }).fill("Buyer tag rehearsal");
    await page
      .getByLabel("Email", { exact: true })
      .fill(`buyer-tag-${randomUUID()}@example.test`);
    await page
      .getByLabel("Password", { exact: true })
      .fill("buyer-tag-rehearsal-test");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Get started" }).click();
    await expect(page).toHaveURL(/\/onboarding$/, { timeout: 20_000 });
  }

  await page.goto(welcomePath);
  const welcome = page.locator("#welcome-sequence-health");
  const enrollment = welcome.getByTestId("welcome-enrollment");
  await welcome
    .getByRole("button", { name: "Connect sample account" })
    .press("Enter");
  await welcome.getByLabel("Signup form").selectOption("101");
  await welcome.getByLabel("Welcome sequence").selectOption("201");
  await welcome
    .getByRole("button", { name: "Start monitoring" })
    .press("Enter");
  await expect(enrollment).toHaveText("1 of 2 · 50%", { timeout: 20_000 });

  await page.goto(appsPath);
  await page
    .getByRole("link", { name: "Purchase-to-Tag Health", exact: true })
    .press("Enter");
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === appsPath &&
      url.searchParams.get("app") === "purchase-to-tag-health",
  );
  const purchase = page.locator("#purchase-to-tag-health");
  const coverage = purchase.getByTestId("purchase-tag-coverage");
  const trace = purchase.getByTestId("purchase-repair-trace");
  const review = purchase.getByRole("button", {
    name: "Review repair for this purchase",
  });

  await purchase
    .getByRole("button", { name: "Connect sample checkout" })
    .press("Enter");
  await purchase.getByLabel("Checkout product").selectOption("401");
  await purchase.getByLabel("Buyer tag").selectOption("301");
  await purchase
    .getByRole("button", { name: "Start monitoring" })
    .press("Enter");
  await expect(coverage).toHaveText("1 of 2 · 50%", { timeout: 20_000 });
  await expect(review).toHaveCount(0);

  await purchase
    .getByRole("button", { name: "Simulate test purchase" })
    .press("Enter");
  await expect(coverage).toHaveText("1 of 3 · 33.3%", { timeout: 20_000 });
  await review.press("Enter");
  await expect(
    purchase.getByRole("heading", { name: "Proposed patch" }),
  ).toBeFocused();
  const scan = await new AxeBuilder({ page })
    .include("#purchase-to-tag-health")
    .analyze();
  expect(
    scan.violations.filter(
      (item) => item.impact === "serious" || item.impact === "critical",
    ),
  ).toEqual([]);

  const terminalSnapshot = apiMode
    ? page.waitForResponse(async (response) => {
        if (
          new URL(response.url()).pathname !== "/v1/purchase_to_tag_health" ||
          !["GET", "POST"].includes(response.request().method()) ||
          !response.ok()
        ) {
          return false;
        }
        const { data } = await response.json();
        return (
          data.pending_attempt_id === null &&
          data.latest_repair_outcome?.lookup_trace?.result === "recovered"
        );
      })
    : null;
  await purchase
    .getByRole("button", { name: "Approve and replay delivery" })
    .press("Enter");
  if (terminalSnapshot) {
    const { data } = await (await terminalSnapshot).json();
    expect(data.report).toMatchObject({ eligible_count: 3 });
    expect(data.latest_repair_outcome.lookup_trace).toMatchObject({
      fixture_id: "tag-handoff",
      retry_delays_seconds: [60, 120],
      steps: [
        { status: 429, elapsed_seconds: 0 },
        { status: 429, elapsed_seconds: 60 },
        { status: 200, elapsed_seconds: 180 },
      ],
    });
  }
  await expect(coverage).toHaveText("2 of 3 · 66.7%", { timeout: 20_000 });
  await expect(trace).toContainText(recoveredTrace);

  await page.reload();
  await expect(coverage).toHaveText("2 of 3 · 66.7%");
  await expect(trace).toContainText(recoveredTrace);
  await purchase.getByText("Delivery history", { exact: true }).press("Enter");
  await purchase
    .getByRole("button", { name: "Replay repaired buyer-tag delivery" })
    .press("Enter");
  await expect(purchase.getByText(/2 duplicates skipped/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(coverage).toHaveText("2 of 3 · 66.7%");

  await page.goto(welcomePath);
  await expect(enrollment).toHaveText("1 of 2 · 50%");
  await expect(welcome.getByTestId("welcome-repair-outcome")).toHaveCount(0);
  expect(unwantedRequests).toEqual([]);
});
