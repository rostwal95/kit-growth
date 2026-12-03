import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("keeps editor formatting and uses credential-free fixture connections @a11y", async ({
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
  const unexpectedRequests: string[] = [];
  page.on("request", (request) => {
    if (!allowedOrigins.has(new URL(request.url()).origin)) {
      unexpectedRequests.push(request.url());
    }
  });

  if (apiMode) {
    await page.goto("/signup");
    await page.getByRole("tab", { name: "Create account" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Editor test creator");
    await page
      .getByLabel("Email", { exact: true })
      .fill(`editor-${randomUUID()}@example.test`);
    await page
      .getByLabel("Password", { exact: true })
      .fill("fixture-editor-test-password");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Get started" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
  }

  await page.goto("/grow/forms/draft/edit");
  const openSettings = page.getByRole("button", {
    name: "Settings",
    exact: true,
  });
  const settings = page.getByRole("dialog", { name: "Form Settings" });
  const editorDialog = page.getByRole("dialog", { name: "Incentive email" });
  await openSettings.press("Enter");
  await settings
    .getByRole("button", { name: "Incentive", exact: true })
    .press("Enter");
  const editEmail = settings.getByRole("button", {
    name: "Edit Email Contents",
  });
  await editEmail.press("Enter");

  const editor = editorDialog.getByRole("textbox", { name: "Email body" });
  await expect(editorDialog.getByLabel("Subject line")).toBeFocused();
  await editor.fill("");
  await editor.evaluate((element) => {
    const clipboard = new DataTransfer();
    clipboard.setData(
      "text/html",
      '<p data-authoring="legacy"><strong>Welcome</strong><img alt="legacy embed"><a href="https://example.test/">Read</a></p>',
    );
    element.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: clipboard,
      }),
    );
  });
  await expect(editor.locator("strong")).toHaveText("Welcome");
  await expect(editor.locator("[data-authoring], img")).toHaveCount(0);
  await expect(editor.getByRole("link", { name: "Read" })).toHaveAttribute(
    "href",
    "https://example.test/",
  );
  await editorDialog
    .getByRole("button", { name: "Align center" })
    .press("Enter");
  await expect(editor).toBeFocused();
  await expect(editor.locator("p").first()).toHaveCSS("text-align", "center");

  const dialogId = await editorDialog.getAttribute("id");
  await expect(editorDialog).toHaveCSS("opacity", "1");
  const audit = await new AxeBuilder({ page })
    .include(`[id="${dialogId}"]`)
    .analyze();
  expect(audit.violations).toEqual([]);
  await editorDialog
    .getByRole("button", { name: "Save", exact: true })
    .press("Enter");
  await editEmail.press("Enter");
  await expect(editor.locator("strong")).toHaveText("Welcome");
  await expect(editor.locator("p").first()).toHaveAttribute("align", "center");
  await expect(editor.locator("[data-authoring], img")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await page.goto("/settings/integrations");
  await page.getByRole("button", { name: "Connect Shopify" }).press("Enter");
  const connection = page.getByRole("dialog", { name: "Connect Shopify" });
  await expect(connection).toContainText(
    `saved in this ${apiMode ? "workspace" : "browser"}`,
  );
  await expect(connection.getByRole("textbox")).toHaveCount(0);
  await connection
    .getByRole("button", { name: "Simulate connection" })
    .press("Enter");

  const disconnect = page.getByRole("button", { name: "Disconnect Shopify" });
  await expect(disconnect).toBeVisible();
  await page.reload();
  await disconnect.press("Enter");
  await expect(
    page.getByRole("button", { name: "Connect Shopify" }),
  ).toBeVisible();
  expect(unexpectedRequests).toEqual([]);
});
