import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDemoStore, resetDemoState } from "@/lib/demo/store";
import { createBrowserAppServices } from "@/lib/services/browser";

describe("demo Growth services", () => {
  beforeEach(async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_RUNTIME", "demo");
    await resetDemoState();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await closeDemoStore();
    indexedDB.deleteDatabase("kit-builders-demo");
  });

  it("loads templates, Growth insights, and settings without fetch", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const services = createBrowserAppServices();

    const [templates, report, settings] = await Promise.all([
      services.templates.list({ type: "form" }),
      services.growthContent.getReport(),
      services.workspaceSettings.get(),
    ]);

    expect(templates).toHaveLength(4);
    expect(templates.map((template) => template.category)).toEqual([
      "Inline",
      "Modal",
      "Slide in",
      "Sticky bar",
    ]);
    expect(report.items).toHaveLength(4);
    expect(report.totals).toMatchObject({ last_30_days: 538, total: 864 });
    expect(settings.domain).toMatchObject({
      customDomain: "sundaydispatch.example.test",
      verified: true,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("persists a local form through create, edit, publish, and delete", async () => {
    const repository = createBrowserAppServices().growthContent;
    const created = await repository.createForm({
      name: "Local launch form",
      display_mode: "inline",
      document: { type: "doc", content: [] },
    });

    await expect(repository.getForm(created.id)).resolves.toMatchObject({
      name: "Local launch form",
      status: "draft",
    });
    await repository.updateForm(created.id, { name: "Launch reader form" });
    await expect(repository.publishForm(created.id)).resolves.toMatchObject({
      name: "Launch reader form",
      status: "published",
    });
    expect(
      (await repository.getReport({ type: "form" })).items.some(
        (item) => item.id === created.id && item.status === "published",
      ),
    ).toBe(true);

    await repository.deleteForm(created.id);
    expect(
      (await repository.getReport({ type: "form" })).items.some(
        (item) => item.id === created.id,
      ),
    ).toBe(false);
  });

  it("persists settings locally", async () => {
    const repository = createBrowserAppServices().workspaceSettings;
    await repository.update({
      domain: { customDomain: "dispatch.example.test", verified: false },
      seo: { title: "Dispatch", description: "A local demo setting" },
      analytics: { googleAnalyticsId: "", facebookPixelId: "" },
    });

    await expect(repository.get()).resolves.toMatchObject({
      domain: { customDomain: "dispatch.example.test", verified: false },
      seo: { title: "Dispatch" },
    });
  });

  it("keeps communication and organization workflows inside the demo store", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const services = createBrowserAppServices();

    const broadcast = await services.broadcasts.create({
      name: "Local launch",
      subject: "A local-only launch",
      document: { type: "doc", content: [] },
    });
    const sequence = await services.sequences.create({
      name: "Local welcome",
      steps: [{ position: 1, delay_days: 0, subject: "Welcome" }],
    });
    const tag = await services.audienceOrganization.createTag({
      name: "Local readers",
    });
    const segment = await services.audienceOrganization.createSegment({
      name: "Local segment",
      rules: {
        op: "and",
        children: [{ field: "email", op: "contains", value: "example" }],
      },
    });
    const integration = await services.integrations.connect("shopify");
    const webhook = await services.webhookEndpoints.create({
      url: "https://example.test/webhooks/local",
      events: ["subscriber.created"],
    });

    expect(await services.broadcasts.get(broadcast.id)).toMatchObject({
      status: "draft",
    });
    expect(await services.sequences.get(sequence.id)).toMatchObject({
      name: "Local welcome",
    });
    expect(await services.audienceOrganization.listTags()).toContainEqual(
      expect.objectContaining({ id: tag.id }),
    );
    expect(await services.audienceOrganization.listSegments()).toContainEqual(
      expect.objectContaining({ id: segment.id }),
    );
    expect(integration.meta).toMatchObject({ external_requests: false });
    expect(await services.webhookEndpoints.list()).toContainEqual(
      expect.objectContaining({ id: webhook.id }),
    );
    expect(await services.notifications.list()).toHaveLength(1);
    await services.notifications.clear();
    expect((await services.notifications.list())[0].read_at).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("creates and deletes recommendations without leaving the browser", async () => {
    const repository = createBrowserAppServices().recommendations;
    expect(await repository.list()).toHaveLength(2);

    const created = await repository.create({
      name: "Local Creator Letter",
      url: "https://example.test/local-creator",
    });
    expect(await repository.list()).toContainEqual(
      expect.objectContaining({
        id: created.id,
        name: "Local Creator Letter",
      }),
    );

    await repository.delete(created.id);
    expect(
      (await repository.list()).some((item) => item.id === created.id),
    ).toBe(false);
  });

  it("fakes public form and landing-page signups plus image upload locally", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const services = createBrowserAppServices();

    const formSubmission = await services.growthContent.submitForm(
      "demo-form-activation",
      {
        email: "form-reader@example.test",
        first_name: "Form",
        last_name: "Reader",
      },
    );
    const submission = await services.growthContent.submitLandingPage(
      "demo-page-newsletter",
      {
        email: "reader@example.test",
        first_name: "Avery",
        last_name: "Reader",
      },
    );
    const image = await services.media.uploadImage(
      new File(["local-image"], "cover.png", { type: "image/png" }),
    );

    expect(submission).toMatchObject({
      landing_page_id: "demo-page-newsletter",
      subscriber_id: expect.stringContaining("demo-subscriber-local"),
    });
    expect(formSubmission).toMatchObject({
      form_id: "demo-form-activation",
      subscriber_id: expect.stringContaining("demo-subscriber-local"),
    });
    expect(
      (await services.subscribers.list({ query: "form-reader@example.test" }))
        .data,
    ).toContainEqual(
      expect.objectContaining({
        email: "form-reader@example.test",
        name: "Form Reader",
      }),
    );
    expect(
      (await services.subscribers.list({ query: "reader@example.test" })).data,
    ).toContainEqual(
      expect.objectContaining({
        email: "reader@example.test",
        name: "Avery Reader",
      }),
    );
    expect(image.url).toMatch(/^data:image\/png;base64,/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
