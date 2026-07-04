import { defineConfig, devices } from "@playwright/test";

const runtime = process.env.E2E_RUNTIME === "api" ? "api" : "demo";
const port = runtime === "api" ? 3201 : 3200;
const externalBaseURL = process.env.E2E_BASE_URL?.replace(/\/+$/, "");
const baseURL = externalBaseURL ?? `http://127.0.0.1:${port}`;
const vercelBypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["html", { open: "never" }], ["list"]] : "list",
  use: {
    baseURL,
    extraHTTPHeaders: vercelBypassSecret
      ? {
          "x-vercel-protection-bypass": vercelBypassSecret,
          "x-vercel-set-bypass-cookie": "true",
        }
      : undefined,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  webServer: externalBaseURL
    ? undefined
    : {
        command:
          runtime === "demo"
            ? `APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo npm run dev -- -p ${port}`
            : `APP_RUNTIME=api NEXT_PUBLIC_APP_RUNTIME=api API_URL=http://127.0.0.1:3001 NEXT_PUBLIC_API_URL=http://127.0.0.1:3001 npm run dev -- -p ${port}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
    },
  ],
});
