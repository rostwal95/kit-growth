import { expect, test } from "@playwright/test";

test("API mode preserves the authenticated-product entry contract", async ({
  page,
}) => {
  test.skip(process.env.E2E_RUNTIME !== "api", "API runtime only");

  await page.goto("/");
  await expect(page).toHaveURL(/\/(signup|dashboard)$/);
});
