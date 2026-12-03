import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("@a11y approves, reloads, and cancels a scheduled broadcast", async ({
  page,
}) => {
  test.slow();
  if (process.env.E2E_RUNTIME === "api") {
    const apiOrigin = process.env.E2E_API_URL ?? "http://127.0.0.1:3001";
    await page.goto("/signup");
    await page.getByRole("tab", { name: "Create account" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Scheduling test");
    await page
      .getByLabel("Email", { exact: true })
      .fill(`schedule-${randomUUID()}@example.test`);
    await page
      .getByLabel("Password", { exact: true })
      .fill("local-broadcast-schedule-test");
    await page.getByRole("checkbox").check();
    const signedIn = page.waitForResponse(
      (response) =>
        response.url() === `${apiOrigin}/v1/sessions` &&
        response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Get started" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    const { data: session } = await (await signedIn).json();
    const subscriber = await page.request.post(`${apiOrigin}/v1/subscribers`, {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "X-Workspace-ID": session.workspaces[0].id,
      },
      data: { email: "approved-recipient@example.test" },
    });
    expect(subscriber.status()).toBe(201);
  }

  await page.goto("/send/broadcasts/new");
  await expect(page).toHaveURL(/\/send\/broadcasts\/[^/]+\/edit$/);
  const subject = "Schedule test newsletter";
  const body = "This is the exact body approved for scheduling.";
  await page.getByPlaceholder("Subject line...").fill(subject);
  await page.getByLabel("Email body").fill(body);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Review and Send" }),
  ).toBeVisible();
  const allActive = page.getByRole("radio", { name: "All active subscribers" });
  await allActive.focus();
  await page.keyboard.press("Space");
  await expect(allActive).toBeChecked();
  await expect(page.getByRole("heading", { name: "Email preview" })).toBeVisible();
  await expect(page.frameLocator('iframe[title="Reviewed email body"]').getByText(body, { exact: true })).toBeVisible();
  const accessibility = await new AxeBuilder({ page })
    .include('[aria-labelledby="email-review-heading"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.getByRole("radio", { name: "Schedule for later" }).check();
  await page
    .getByRole("button", { name: "Schedule broadcast", exact: true })
    .click();
  await expect(page).toHaveURL(/\/send\/broadcasts$/);

  const row = page.getByRole("row").filter({ hasText: subject });
  await expect(row.getByText("Scheduled", { exact: true })).toBeVisible();
  await expect(
    row.getByText("All active subscribers", { exact: true }),
  ).toBeVisible();
  await row.getByRole("link", { name: subject }).click();
  await expect(page).toHaveURL(/\/publish$/);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Broadcast scheduled" }),
  ).toBeVisible();
  await expect(
    page.getByText("All active subscribers", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel schedule" }).click();
  await expect(
    page.getByRole("heading", { name: "Review and Send" }),
  ).toBeVisible();
  await page.goto("/send/broadcasts");
  await expect(row.getByText("Draft", { exact: true }).first()).toBeVisible();
});
