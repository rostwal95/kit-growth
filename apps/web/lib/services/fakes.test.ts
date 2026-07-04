import { describe, expect, it } from "vitest";
import { createFakeExternalServices } from "@/lib/services/fakes";

describe("fake external services", () => {
  it("uses deterministic IDs and advances a simulated delivery", async () => {
    const services = createFakeExternalServices();

    await expect(
      services.mailer.sendBroadcast({ broadcastId: "broadcast-1" }),
    ).resolves.toEqual({
      deliveryId: "demo-mail-1",
    });
    await expect(services.mailer.advanceDelivery("demo-mail-1")).resolves.toBe(
      "processing",
    );
    await expect(
      services.webhooks.dispatch({
        endpointId: "endpoint-1",
        eventName: "subscriber.created",
        payload: {},
      }),
    ).resolves.toEqual({ deliveryId: "demo-webhook-1", simulated: true });
  });

  it("changes only fixture billing state", async () => {
    const services = createFakeExternalServices();

    await expect(services.billing.startUpgrade("creator-pro")).resolves.toEqual(
      { status: "completed" },
    );
    await expect(services.billing.getPlan()).resolves.toEqual({
      key: "creator-pro",
      status: "active",
    });
    await expect(services.kit.getAccount()).resolves.toMatchObject({
      id: 29001,
      plan_type: "creator",
    });
  });
});
