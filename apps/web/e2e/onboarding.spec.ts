import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("@a11y previews the sample workspace and advances onboarding with the keyboard", async ({
  page,
}) => {
  await page.goto("/signup");
  await expect(
    page.getByText("Workspace preview", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Welcome video", { exact: true })).toHaveCount(0);
  const poster = await page.request.get("/onboarding/video-preview.png");
  expect(poster.ok()).toBe(true);
  expect(poster.headers()["content-type"]).toContain("image/png");
  const posterBytes = await poster.body();
  expect(posterBytes.readUInt32BE(16)).toBe(960);
  expect(posterBytes.readUInt32BE(20)).toBe(720);

  await page.goto("/onboarding");
  const artwork = page.getByRole("img", {
    name: /The Sunday Dispatch demo dashboard/,
  });
  await expect(artwork).toBeVisible();
  await expect
    .poll(() =>
      artwork.evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);

  await page.getByRole("button", { name: "No", exact: true }).press("Enter");
  await page.getByRole("button", { name: "Continue" }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "How big is your audience?" }),
  ).toBeFocused();
  await expect(page.locator('[aria-current="step"]:visible')).toContainText(
    "Audience size",
  );

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.filter(
      ({ impact }) => impact === "serious" || impact === "critical",
    ),
  ).toEqual([]);
});

test("opens a content-based template preview and restores keyboard focus", async ({
  page,
}) => {
  test.skip(process.env.E2E_RUNTIME === "api", "Demo template fixtures only");
  await page.goto("/grow/templates");
  const trigger = page.getByRole("button", {
    name: "Preview Sunday newsletter home",
  });
  await trigger.press("Enter");
  const preview = page.getByRole("dialog", { name: "Sunday newsletter home" });
  await expect(
    preview.getByText(
      "Practical systems and field notes for a durable creative business.",
    ),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});
