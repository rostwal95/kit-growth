import { expect, test } from "@playwright/test";

const demoRoutes = [
  "/dashboard",
  "/dashboard/insights",
  "/grow/subscribers",
  "/grow/profile",
  "/grow/profile/reports",
  "/grow/landing-pages",
  "/grow/landing-pages/demo-page-newsletter/edit",
  "/grow/landing-pages/demo-page-newsletter/preview",
  "/grow/forms",
  "/grow/forms/demo-form-activation/edit",
  "/grow/forms/new",
  "/grow/forms/reports",
  "/grow/incentives",
  "/grow/new",
  "/grow/recommendations",
  "/grow/templates",
  "/grow/templates/demo-page-newsletter/preview",
  "/send/broadcasts",
  "/send/broadcasts/demo-broadcast-1/edit",
  "/send/broadcasts/demo-broadcast-1/publish",
  "/send/broadcasts/new",
  "/send/broadcasts/reports",
  "/send/snippets",
  "/send/snippets/examples",
  "/send/snippets/new",
  "/send/templates",
  "/automations/integrations",
  "/automations/rss",
  "/automations/rules",
  "/automations/sequences",
  "/automations/sequences/demo-sequence-welcome",
  "/automations/sequences/examples",
  "/automations/sequences/new",
  "/automations/visual",
  "/earn/payouts",
  "/earn/products",
  "/earn/tip-jar",
  "/learn/community",
  "/learn/docs",
  "/notifications",
  "/settings",
  "/settings/billing",
  "/settings/domains",
  "/settings/integrations",
  "/settings/team",
  "/subscribers",
  "/subscribers/demo-subscriber-4",
  "/subscribers/segments",
] as const;

test.use({ screenshot: "off", trace: "off" });

test.describe("demo route health", () => {
  test.skip(process.env.E2E_RUNTIME === "api", "Demo runtime only");

  for (const route of demoRoutes) {
    test(`${route} renders without external requests or runtime errors`, async ({
      page,
      baseURL,
    }) => {
      const expectedOrigin = new URL(baseURL ?? "http://127.0.0.1:3200").origin;
      const externalRequests: string[] = [];
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];

      page.on("request", (request) => {
        if (new URL(request.url()).origin !== expectedOrigin) {
          externalRequests.push(request.url());
        }
      });
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") consoleErrors.push(message.text());
      });

      const response = await page.goto(route, { waitUntil: "networkidle" });

      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator("main")).toBeVisible();
      await expect(page.getByText("404", { exact: true })).toHaveCount(0);
      expect(externalRequests).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    });
  }

  test("simulates product mutations without credentials or external calls", async ({
    page,
    baseURL,
  }) => {
    const expectedOrigin = new URL(baseURL ?? "http://127.0.0.1:3200").origin;
    const externalRequests: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== expectedOrigin) {
        externalRequests.push(request.url());
      }
    });

    await page.goto("/settings/integrations");
    await page.getByRole("button", { name: "Connect Shopify" }).click();
    await expect(page.getByRole("dialog")).toContainText("saved in this browser");
    await expect(page.getByLabel("API key")).toHaveCount(0);
    const simulateConnectionButton = page.getByRole("button", {
      name: "Simulate connection",
    });
    await simulateConnectionButton.focus();
    await simulateConnectionButton.press("Enter");
    await expect(
      page.getByRole("button", { name: "Disconnect Shopify" }),
    ).toBeVisible();

    await page.goto("/settings/integrations");
    const addEndpointButton = page.getByRole("button", {
      name: "Add endpoint",
    });
    await addEndpointButton.focus();
    await addEndpointButton.press("Enter");
    await page
      .getByLabel("Webhook URL")
      .fill("https://example.test/webhooks/e2e");
    const saveEndpointButton = page.getByRole("button", {
      name: "Add simulated endpoint",
    });
    await saveEndpointButton.focus();
    await saveEndpointButton.press("Enter");
    await expect(
      page.getByText("https://example.test/webhooks/e2e"),
    ).toBeVisible();

    await page.goto("/automations/sequences/new");
    await page.getByLabel("Sequence name").fill("Demo welcome loop");
    await page.getByLabel("First email subject").fill("Welcome aboard");
    await page.getByRole("button", { name: "Create sequence" }).click();
    await expect(page).toHaveURL(
      /\/automations\/sequences\/demo-sequence-local-/,
    );
    await expect(
      page.getByRole("heading", { name: "Demo welcome loop" }),
    ).toBeVisible();

    await page.goto("/send/broadcasts/new");
    await expect(page).toHaveURL(
      /\/send\/broadcasts\/demo-broadcast-local-.*\/edit/,
    );
    await expect(
      page.getByText("Untitled Broadcast", { exact: true }),
    ).toBeVisible();

    expect(externalRequests).toEqual([]);
  });
});
