import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.describe("browser-local capture previews", () => {
  test.skip(process.env.E2E_RUNTIME === "api", "Demo runtime only");

  test("previews, publishes, and tests a form without uploading its draft", async ({
    page,
    browser,
    context,
    baseURL,
  }, testInfo) => {
    test.slow();
    const requests: string[] = [];
    const expectedOrigin = new URL(baseURL!).origin;
    context.on("request", (request) => {
      const url = new URL(request.url());
      if (
        url.origin !== expectedOrigin ||
        url.pathname.startsWith("/api/drafts")
      ) {
        requests.push(request.url());
      }
    });

    await page.goto("/grow/forms/draft/edit", {
      waitUntil: "networkidle",
    });
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    const draft = page.getByRole("dialog", { name: "Draft preview" });
    await expect(draft).toBeVisible();
    await expect(
      draft.getByRole("button", { name: /confirm your subscription/i }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Preview", exact: true }),
    ).toBeFocused();

    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page).toHaveURL(/\/grow\/forms\/demo-form-local-.+\/edit$/);
    await page.reload();
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await page.getByRole("button", { name: "Publish now" }).click();
    const preview = page.getByRole("link", { name: "Open published preview" });
    const previewUrl = await preview.getAttribute("href");
    expect(previewUrl).toBeTruthy();
    await preview.click();
    await expect(
      page.getByRole("heading", { name: "Browser-local published preview" }),
    ).toBeVisible();
    await page.getByLabel("First name").fill("Demo");
    await page.getByLabel("Email address").fill("capture-preview@example.test");
    await page
      .getByRole("button", { name: /confirm your subscription/i })
      .click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Test signup saved in this browser." }),
    ).toBeVisible();
    expect(requests).toEqual([]);

    const otherContext = await browser.newContext({
      storageState: testInfo.project.use.storageState,
    });
    try {
      const otherPage = await otherContext.newPage();
      await otherPage.goto(previewUrl!);
      await expect(
        otherPage.getByRole("heading", { name: "Preview unavailable" }),
      ).toBeVisible();
    } finally {
      await otherContext.close();
    }
  });
});

async function createLocalCreator(page: Page, baseURL: string) {
  await page.goto(new URL("/signup", baseURL).href);
  await page.getByRole("tab", { name: "Create account" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Capture test creator");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`capture-${randomUUID()}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("local-capture-test-password");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Get started" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
}

test("keeps Rails capture drafts scoped to their authenticated workspace", async ({
  page,
  browser,
  baseURL,
}) => {
  test.skip(process.env.E2E_RUNTIME !== "api", "API runtime only");
  test.slow();
  if (!baseURL) throw new Error("API browser base URL is required.");
  await createLocalCreator(page, baseURL);
  await page.goto("/grow/forms/draft/edit", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/grow\/forms\/[0-9a-f-]+\/edit$/);
  const privateDraftUrl = page.url();
  await page.reload();
  await expect(
    page.getByText("Newsletter popup", { exact: true }),
  ).toBeVisible();

  const otherContext = await browser.newContext();
  try {
    const otherPage = await otherContext.newPage();
    await createLocalCreator(otherPage, baseURL);
    await otherPage.goto(privateDraftUrl);
    await expect(
      otherPage.getByRole("heading", { name: "Form unavailable" }),
    ).toBeVisible();
  } finally {
    await otherContext.close();
  }
});

test("@a11y renders a published landing page's configured thank-you view", async ({
  page,
}) => {
  test.skip(process.env.E2E_RUNTIME !== "api", "API runtime only");
  const api = process.env.E2E_API_URL ?? "http://127.0.0.1:3001";
  const credentials = {
    email: `capture-${randomUUID()}@example.test`,
    password: "fixture-thank-you-test",
  };
  const registration = await page.request.post(`${api}/v1/users`, {
    data: { ...credentials, name: "Capture thank-you creator" },
  });
  expect(registration.status()).toBe(201);
  const session = await page.request.post(`${api}/v1/sessions`, {
    data: credentials,
  });
  expect(session.ok()).toBe(true);
  const {
    data: { access_token, workspaces },
  } = await session.json();
  const headers = {
    Authorization: `Bearer ${access_token}`,
    "X-Workspace-ID": workspaces[0].id,
  };
  const capture = await page.request.post(`${api}/v1/landing_pages`, {
    headers,
    data: {
      name: "The Dispatch",
      document: { type: "doc", content: [] },
      settings: {
        general: { successAction: "redirect_thank_you" },
        editor: {
          blocks: ["hero", "form"],
          content: { hero: { headline: "Join The Dispatch" } },
          thankYouBlocks: ["hero", "text"],
          thankYouContent: {
            hero: { headline: "Thanks for joining The Dispatch" },
            text: { body: "Your first issue arrives next week." },
          },
        },
      },
    },
  });
  expect(capture.status()).toBe(201);
  const {
    data: { id },
  } = await capture.json();
  const publication = await page.request.post(
    `${api}/v1/landing_pages/${id}/publish`,
    { headers },
  );
  expect(publication.ok()).toBe(true);

  await page.goto(`/p/~${id}`);
  await expect(
    page.getByRole("heading", { name: "Join The Dispatch" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await page.goto(`/p/~${id}?view=thank-you`);
  await expect(
    page.getByRole("heading", { name: "Thanks for joining The Dispatch" }),
  ).toBeVisible();
  await expect(
    page.getByText("Your first issue arrives next week."),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveCount(0);
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});
