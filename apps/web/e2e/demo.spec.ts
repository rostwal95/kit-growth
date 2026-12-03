import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("credential-free demo", () => {
  test.skip(process.env.E2E_RUNTIME === "api", "Demo runtime only");

  test.beforeEach(async ({ context, baseURL }) => {
    const expectedOrigin = new URL(baseURL ?? "http://127.0.0.1:3200").origin;
    context.on("request", (request) => {
      const requestOrigin = new URL(request.url()).origin;
      expect(
        requestOrigin,
        `unexpected external request: ${request.url()}`,
      ).toBe(expectedOrigin);
    });
  });

  test("enters the seeded dashboard and resets browser-local state", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page).toHaveTitle("Kit Growth");
    await expect(
      page.getByRole("heading", {
        name: "See where creator workflows break.",
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
    await page.getByRole("link", { name: /try the interactive demo/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(/data stays in this browser/i)).toBeVisible();
    await expect(page.getByText("4,286", { exact: true })).toBeVisible();
    await expect(
      page.getByText("The small systems that compound"),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: /turn a good idea into a measurable audience moment/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByText(/early readout: insufficient evidence/i),
    ).toBeVisible();

    await page.getByRole("button", { name: /reset demo/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText("4,286", { exact: true })).toBeVisible();
  });

  test("@a11y has no automatically detectable serious issues on entry", async ({
    page,
  }) => {
    await page.goto("/");
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    );
    expect(serious).toEqual([]);
  });

  test("offers an honest simulated login path", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/signup$/);
    await expect(page.getByText(/authentication is simulated/i)).toBeVisible();
    await page
      .getByLabel("Email", { exact: true })
      .fill("creator@example.test");
    await page.getByLabel("Password", { exact: true }).fill("demo-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(/no credentials were sent/i)).toBeVisible();
  });

  test("serves seeded public pages without an API", async ({ page }) => {
    const profileResponse = await page.goto("/sunday-dispatch");
    expect(profileResponse?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: "The Sunday Dispatch" }),
    ).toBeVisible();
    await expect(page.getByText("@sunday-dispatch")).toBeVisible();

    const landingPageResponse = await page.goto("/p/sunday-dispatch");
    expect(landingPageResponse?.status()).toBe(200);
    await expect(page.getByText("The Sunday Dispatch")).toBeVisible();

    const formResponse = await page.goto("/forms/demo-form-activation");
    expect(formResponse?.status()).toBe(200);
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Confirm your subscription" }),
    ).toBeVisible();
    await page.getByLabel("First name").fill("Release");
    await page.getByLabel("Email address").fill("public-demo@example.test");
    await page
      .getByRole("button", { name: "Confirm your subscription" })
      .click();
    await expect(
      page.getByText("Test signup saved in this browser. No email was sent."),
    ).toBeVisible();
  });

  test("explores the traceable Growth Command Center", async ({ page }) => {
    await page.goto("/dashboard/insights");
    await expect(
      page.getByRole("heading", { name: "Growth Command Center" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Growing creator" }),
    ).toBeVisible();
    await expect(
      page.getByText("activation.capture_published_24h", { exact: true }),
    ).toBeVisible();

    await page.getByLabel("Creator scenario").click();
    await page.getByRole("option", { name: "New creator" }).click();
    await expect(
      page.getByRole("heading", { name: "New creator" }),
    ).toBeVisible();
    await page.getByLabel("Analysis window").click();
    await page.getByRole("option", { name: "7 days" }).click();
    await expect(page.getByText("30 eligible")).toBeVisible();
  });

  test("browses and updates subscribers without an API", async ({ page }) => {
    await page.goto("/grow/subscribers");
    await expect(
      page.getByRole("heading", { name: "Subscribers" }),
    ).toBeVisible();
    await expect(
      page.getByText("Showing 1–10 of 4,286 subscribers"),
    ).toBeVisible();
    await expect(page.getByText("maya.chen.1@example.test")).toBeVisible();

    await page
      .getByPlaceholder("Search subscribers")
      .fill("maya.chen.1@example.test");
    await expect(page.getByText("Showing 1–1 of 1 subscribers")).toBeVisible();

    await page
      .getByRole("button", { name: "Add subscriber", exact: true })
      .click();
    const addSubscriberDialog = page.getByRole("dialog");
    await addSubscriberDialog
      .getByLabel("Name", { exact: true })
      .fill("Release Tester");
    await addSubscriberDialog
      .getByLabel("Email", { exact: true })
      .fill("release.tester@example.test");
    const submitSubscriber = addSubscriberDialog.getByRole("button", {
      name: "Add subscriber",
      exact: true,
    });
    await submitSubscriber.focus();
    await submitSubscriber.press("Enter");
    await expect(page.getByText("Subscriber added")).toBeVisible();
  });

  test("creates a seeded form without credentials or external requests", async ({
    page,
  }) => {
    await page.goto("/grow/new");
    await expect(
      page.getByRole("heading", { name: "Create a growth asset" }),
    ).toBeVisible();
    await page.getByRole("link", { name: /choose form/i }).click();

    await expect(
      page.getByRole("heading", { name: "Choose a form format" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /inline/i }).click();
    await expect(
      page.getByRole("heading", { name: "Choose a form template" }),
    ).toBeVisible();
    await expect(page.getByText("Clean inline signup")).toBeVisible();
    await page.getByRole("button", { name: "Choose", exact: true }).click();

    await expect(page).toHaveURL(
      /\/grow\/forms\/demo-form-local-[0-9a-f-]+\/edit/,
    );
    await expect(page.getByText("Failed to load form templates")).toHaveCount(
      0,
    );
  });

  test("loads Growth reporting, recommendations, and settings locally", async ({
    page,
  }) => {
    await page.goto("/grow/landing-pages");
    await expect(
      page.getByRole("heading", { name: "Landing pages & forms" }),
    ).toBeVisible();
    await expect(page.getByText("538", { exact: true })).toBeVisible();

    await page.goto("/grow/recommendations");
    await expect(
      page.getByRole("heading", { name: "Recommendations" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Incoming" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByText("The Creative Systems Letter", { exact: true }),
    ).toBeVisible();

    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.getByText("Failed to load settings")).toHaveCount(0);
  });

  test("edits the seeded Creator Profile and opens deterministic reports", async ({
    page,
  }) => {
    await page.goto("/grow/profile");
    await expect(
      page.getByRole("heading", { name: "The Sunday Dispatch" }),
    ).toBeVisible();
    await expect(
      page.getByText(/practical systems and field notes/i),
    ).toBeVisible();

    await page.getByRole("button", { name: "Custom Pages" }).click();
    await page.getByRole("button", { name: "Add custom page" }).click();
    await expect(page.getByText("Custom page 2")).toBeVisible();

    await page
      .getByRole("button", { name: "Back to profile settings" })
      .click();
    await page.getByRole("link", { name: "Reports" }).click();
    await expect(page).toHaveURL(/\/grow\/profile\/reports$/);
    await expect(
      page.getByText("1,284", { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText("96", { exact: true }).first()).toBeVisible();
    await expect(
      page.getByText("7.48%", { exact: true }).first(),
    ).toBeVisible();
  });

  test("shows seeded broadcasts with Kit-aligned status language", async ({
    page,
  }) => {
    await page.goto("/send/broadcasts");
    await expect(
      page.getByRole("heading", { name: "Broadcasts" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "The small systems that compound" }),
    ).toBeVisible();
    await expect(page.getByText("Published").first()).toBeVisible();

    await page
      .getByRole("textbox", { name: "Search broadcasts" })
      .fill("1,000 readers");
    await expect(
      page.getByRole("link", {
        name: "A practical guide to your first 1,000 readers",
      }),
    ).toBeVisible();
  });

  test("explores simulated apps and Kit V4 contracts without external requests", async ({
    page,
  }) => {
    await page.goto("/automations/integrations");
    await expect(
      page.getByRole("heading", { name: "Apps & integrations" }),
    ).toBeVisible();
    await page
      .locator("summary")
      .filter({ hasText: "Developer fixture details" })
      .click();
    await expect(page.getByText("external_requests: false")).toBeVisible();
    await expect(page.getByText("Creator growth checklist")).toBeVisible();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("Archived workshop")).toBeVisible();
  });

  test("reuses the growth kernel for retention and monetization simulations", async ({
    page,
  }) => {
    await page.goto("/dashboard/insights");
    await page
      .locator("summary")
      .filter({ hasText: "Demo simulation lab" })
      .click();
    await page.getByRole("button", { name: /simulate reactivation/i }).click();
    await expect(page.getByText("creator_reactivated")).toBeVisible();
    await page.getByRole("button", { name: /preview creator pro/i }).click();
    await expect(page.getByText("billing_plan_viewed")).toBeVisible();
    await page.getByRole("button", { name: /simulate upgrade/i }).click();
    await expect(page.getByText("billing_upgrade_completed")).toBeVisible();
    await expect(
      page.getByText(/external_requests: false/i).last(),
    ).toBeVisible();
  });

  test("@a11y has no automatically detectable serious issues in the command center", async ({
    page,
  }) => {
    await page.goto("/dashboard/insights");
    await expect(
      page.getByRole("heading", { name: "Growth Command Center" }),
    ).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    );
    expect(serious).toEqual([]);
  });

  test("@a11y keeps the optimized product surfaces free of serious issues", async ({
    page,
  }) => {
    for (const route of [
      "/grow/subscribers",
      "/subscribers/demo-subscriber-4",
      "/settings/integrations",
      "/send/templates",
    ]) {
      await page.goto(route);
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations.filter((violation) =>
        ["serious", "critical"].includes(violation.impact ?? ""),
      );
      expect(serious, `serious accessibility findings on ${route}`).toEqual([]);
    }
  });

  test("@a11y keeps the form settings workflow free of serious issues", async ({
    page,
  }) => {
    await page.goto("/grow/forms/demo-form-activation/edit");
    const settingsButton = page.getByRole("button", { name: "Settings" });
    await settingsButton.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.evaluate(async (element) => {
      await Promise.allSettled(
        element
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      );
    });

    const results = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .analyze();
    const serious = results.violations.filter((violation) =>
      ["serious", "critical"].includes(violation.impact ?? ""),
    );
    expect(serious).toEqual([]);
  });

  test("@visual captures the public entry and dashboard", async ({
    page,
  }, testInfo) => {
    await page.goto("/");
    await testInfo.attach("demo-entry", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });

    await page.getByRole("link", { name: /try the interactive demo/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await testInfo.attach("demo-dashboard", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });

    await page.goto("/dashboard/insights");
    await expect(
      page.getByRole("heading", { name: "Growth Command Center" }),
    ).toBeVisible();
    await testInfo.attach("growth-command-center", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });

    await page.goto("/grow/subscribers");
    await expect(
      page.getByRole("heading", { name: "Subscribers" }),
    ).toBeVisible();
    await testInfo.attach("subscribers-management", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });
  });
});
