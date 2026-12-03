import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClient } from "@/lib/api";
import { publicImage, publicLink } from "@/lib/publicContentUrls";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("published capture boundaries", () => {
  it("only accepts web destinations and excludes remote image requests in the demo", () => {
    expect(publicLink("/thank-you")).toBe("/thank-you");
    expect(publicLink("https://example.test/thank-you")).toBe(
      "https://example.test/thank-you",
    );
    expect(publicLink("//example.test")).toBeUndefined();
    expect(publicLink("data:text/plain,preview")).toBeUndefined();
    expect(publicImage("https://example.test/cover.png", true)).toBeUndefined();
    expect(publicImage("/onboarding/video-preview.png", true)).toBe(
      "/onboarding/video-preview.png",
    );
    expect(publicImage("data:image/png;base64,dGVzdA==", true)).toBe(
      "data:image/png;base64,dGVzdA==",
    );
    expect(
      publicImage("data:image/svg+xml;base64,dGVzdA==", true),
    ).toBeUndefined();
  });

  it("omits the product bearer token and workspace on public fetches and opt-ins", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => Response.json({ data: {} }));
    vi.stubGlobal("fetch", fetcher);
    const api = new ApiClient({
      accessToken: "local-test-token",
      workspaceId: "private-test-workspace",
    });

    await api.getPublicLandingPage("~published-reference");
    await api.getPublicCreatorProfile("creator");
    await api.getPublicForm("public-form");
    await api.submitForm("public-form", { email: "reader@example.test" });
    await api.submitLandingPage("public-page", {
      email: "reader@example.test",
    });

    for (const [, init] of fetcher.mock.calls) {
      const headers = new Headers(init?.headers);
      expect(headers.has("Authorization")).toBe(false);
      expect(headers.has("X-Workspace-ID")).toBe(false);
      expect(init?.credentials).toBe("omit");
    }
  });
});
