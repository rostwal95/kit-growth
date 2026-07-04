import { afterEach, describe, expect, it, vi } from "vitest";
import {
  resolvePublicCreatorProfile,
  resolvePublicForm,
  resolvePublicLandingPage,
} from "@/lib/publicContent";

describe("demo public content", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("resolves the seeded creator profile without a network request", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await expect(
      resolvePublicCreatorProfile("sunday-dispatch"),
    ).resolves.toMatchObject({
      handle: "sunday-dispatch",
      name: "The Sunday Dispatch",
      workspace_id: "demo-workspace",
    });
    await expect(
      resolvePublicCreatorProfile("missing-profile"),
    ).resolves.toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("only exposes seeded landing pages and forms that are published", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await expect(
      resolvePublicLandingPage("sunday-dispatch"),
    ).resolves.toMatchObject({ id: "demo-page-newsletter" });
    await expect(
      resolvePublicLandingPage("creator-systems-workbook"),
    ).resolves.toBeNull();
    await expect(
      resolvePublicForm("demo-form-activation"),
    ).resolves.toMatchObject({
      status: "published",
    });
    await expect(resolvePublicForm("missing-form")).resolves.toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
