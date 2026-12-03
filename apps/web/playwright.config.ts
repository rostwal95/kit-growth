import { defineConfig, devices } from "@playwright/test";
import { join } from "node:path";
import { tmpdir } from "node:os";

const runtime = process.env.E2E_RUNTIME === "api" ? "api" : "demo";
const port = Number(
  process.env.E2E_WEB_PORT ?? (runtime === "api" ? 3201 : 3200),
);
const apiUrl = process.env.E2E_API_URL ?? "http://127.0.0.1:3001";
const externalBaseURL = process.env.E2E_BASE_URL?.replace(/\/+$/, "");
const baseURL = externalBaseURL ?? `http://127.0.0.1:${port}`;
const bootstrapProtection =
  externalBaseURL && Boolean(process.env.VERCEL_AUTOMATION_BYPASS_SECRET);
const protectedState = externalBaseURL
  ? (process.env.E2E_PROTECTED_STORAGE_STATE ??
    (bootstrapProtection
      ? join(tmpdir(), `kit-vercel-session-${process.pid}.json`)
      : undefined))
  : undefined;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: bootstrapProtection
    ? "./playwright.protected-setup.ts"
    : undefined,
  outputDir: process.env.E2E_OUTPUT_DIR ?? "./test-results",
  workers: process.env.E2E_WORKERS
    ? Number(process.env.E2E_WORKERS)
    : undefined,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["html", { open: "never" }], ["list"]] : "list",
  use: {
    baseURL,
    storageState: protectedState,
    trace: protectedState ? "off" : "on-first-retry",
    screenshot: "only-on-failure",
  },
  webServer: externalBaseURL
    ? undefined
    : {
        command:
          runtime === "demo"
            ? `APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo npm run dev -- -p ${port}`
            : `APP_RUNTIME=api NEXT_PUBLIC_APP_RUNTIME=api npm run dev -- -p ${port}`,
        env:
          runtime === "api"
            ? { API_URL: apiUrl, NEXT_PUBLIC_API_URL: apiUrl }
            : {},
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
