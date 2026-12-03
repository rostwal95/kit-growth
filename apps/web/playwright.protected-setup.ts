import { request, type FullConfig } from "@playwright/test";
import { rm, writeFile } from "node:fs/promises";

export default async function setup(config: FullConfig) {
  const { baseURL, storageState } = config.projects[0].use;
  if (
    typeof storageState !== "string" ||
    !baseURL ||
    !/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(baseURL)
  ) {
    throw new Error(
      "A protected browser run requires an immutable Vercel deployment URL.",
    );
  }

  const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  if (!secret) throw new Error("Missing Vercel protection bypass secret.");
  delete process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

  const client = await request.newContext();
  try {
    const response = await client.get(
      `${baseURL}/onboarding/video-preview.png`,
      {
        headers: {
          "x-vercel-protection-bypass": secret,
          "x-vercel-set-bypass-cookie": "true",
        },
        maxRedirects: 0,
      },
    );
    if (response.status() >= 400) {
      throw new Error(
        `Vercel protection bootstrap returned ${response.status()}.`,
      );
    }
    const state = await client.storageState();
    const host = new URL(baseURL).hostname;
    const cookies = state.cookies.filter(
      (cookie) => cookie.domain.replace(/^\./, "") === host,
    );
    if (!cookies.length)
      throw new Error("Vercel did not issue a deployment-scoped cookie.");
    await writeFile(storageState, JSON.stringify({ cookies, origins: [] }), {
      mode: 0o600,
      flag: "wx",
    });
  } finally {
    await client.dispose();
  }
  process.env.E2E_PROTECTED_STORAGE_STATE = storageState;

  return () => rm(storageState, { force: true });
}
