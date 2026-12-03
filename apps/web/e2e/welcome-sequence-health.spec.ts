import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const path = "/automations/integrations?app=welcome-sequence-health";
const apiMode = process.env.E2E_RUNTIME === "api";

test("tracks a sample signup through approval, replay, and disconnect @a11y", async ({
  page,
  browser,
  baseURL,
}, testInfo) => {
  const unwanted: string[] = [];
  const allowedOrigins = new Set([new URL(baseURL!).origin]);
  if (apiMode)
    allowedOrigins.add(
      new URL(process.env.E2E_API_URL ?? "http://127.0.0.1:3001").origin,
    );
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      !allowedOrigins.has(url.origin) ||
      url.pathname.startsWith("/api/drafts")
    )
      unwanted.push(url.href);
  });

  if (apiMode) {
    await page.goto("/signup");
    await page.getByRole("tab", { name: "Create account" }).click();
    const name = `Welcome Health ${randomUUID().slice(0, 8)}`;
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page
      .getByLabel("Email", { exact: true })
      .fill(`${randomUUID()}@example.test`);
    await page
      .getByLabel("Password", { exact: true })
      .fill("welcome-health-test-2026");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Get started" }).click();
    await expect(page).toHaveURL(/\/onboarding$/, { timeout: 20_000 });
    await page.goto("/dashboard");
    await page.getByRole("link", { name: /welcome sequence health/i }).click();
  } else {
    await page.goto("/");
    await page
      .getByRole("link", { name: "Start the 90-second walkthrough" })
      .click();
  }

  const health = page.locator("#welcome-sequence-health");
  await expect(
    health.getByRole("heading", { name: "Welcome Sequence Health" }),
  ).toBeVisible();
  await health
    .getByRole("button", { name: "Connect sample account" })
    .press("Enter");
  await health.getByLabel("Signup form").selectOption("101");
  await health.getByLabel("Welcome sequence").selectOption("201");
  await health.getByRole("button", { name: "Start monitoring" }).click();
  const enrollment = health.getByTestId("welcome-enrollment");
  await expect(enrollment).toHaveText("1 of 2 · 50%", { timeout: 20_000 });
  await expect(health.getByText("1 pending")).toBeVisible();

  await health.getByRole("button", { name: "Simulate test signup" }).click();
  await expect(enrollment).toHaveText("1 of 3 · 33.3%", { timeout: 20_000 });
  await health
    .getByRole("button", { name: "Change routing for future signups" })
    .click();
  await expect(
    health.getByRole("heading", { name: "Change routing for future signups" }),
  ).toBeVisible();
  await health.getByRole("button", { name: "Approve and run test" }).click();
  await expect(enrollment).toHaveText("2 of 4 · 50%", { timeout: 20_000 });

  await page.reload();
  await expect(enrollment).toHaveText("2 of 4 · 50%");
  await health.getByText("Delivery history", { exact: true }).click();
  await health
    .getByRole("button", { name: "Replay reviewed simulation delivery" })
    .click();
  await expect(health.getByText(/2 duplicates skipped/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(enrollment).toHaveText("2 of 4 · 50%");

  const scan = await new AxeBuilder({ page })
    .include("#welcome-sequence-health")
    .analyze();
  expect(
    scan.violations.filter((item) =>
      ["serious", "critical"].includes(item.impact ?? ""),
    ),
  ).toEqual([]);

  if (!apiMode) {
    const isolated = await browser.newContext({
      baseURL,
      storageState: testInfo.project.use.storageState,
    });
    try {
      const other = await isolated.newPage();
      await other.goto(path);
      await expect(
        other.getByRole("button", { name: "Connect sample account" }),
      ).toBeVisible();
    } finally {
      await isolated.close();
    }
  }

  await health.getByRole("button", { name: "Pause monitor" }).click();
  await expect(health.getByText("Paused", { exact: true })).toBeVisible();
  await expect(health.getByLabel("Signup form")).toBeDisabled();
  await health.getByRole("button", { name: "Resume monitor" }).click();
  await health
    .getByRole("button", { name: "Disconnect sample account" })
    .click();
  await expect(
    health.getByRole("button", { name: "Connect sample account" }),
  ).toBeVisible();
  expect(unwanted).toEqual([]);
});
