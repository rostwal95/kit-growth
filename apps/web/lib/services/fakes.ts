import type {
  BillingProvider,
  KitProvider,
  Mailer,
  SimulatedDeliveryStatus,
  WebhookDispatcher,
} from "@/lib/services/contracts";
import kitFixtures from "@/lib/demo/kitFixtures.json";
import type {
  KitBroadcastRecord,
  KitFormRecord,
  KitPage,
  KitPagination,
  KitSubscriberRecord,
} from "@/lib/api";

export type FakeExternalServices = {
  mailer: Mailer;
  webhooks: WebhookDispatcher;
  billing: BillingProvider;
  kit: KitProvider;
};

const deliveryTimeline: SimulatedDeliveryStatus[] = [
  "queued",
  "processing",
  "delivered",
  "opened",
  "clicked",
];

const encodeCursor = (offset: number) =>
  globalThis.btoa(JSON.stringify([offset])).replaceAll("=", "");

const decodeCursor = (cursor?: string) => {
  if (!cursor) return 0;
  const padding = "=".repeat((4 - (cursor.length % 4)) % 4);
  return Number(JSON.parse(globalThis.atob(`${cursor}${padding}`))[0]);
};

const fixturePage = <T>(
  items: T[],
  input: { after?: string; before?: string; perPage?: number } = {},
): KitPage<T> => {
  const perPage = input.perPage || 2;
  const cursorOffset = decodeCursor(input.after || input.before);
  const start = input.before
    ? Math.max(cursorOffset - perPage, 0)
    : cursorOffset;
  const data = items.slice(start, start + perPage);
  const finish = start + data.length;
  const pagination: KitPagination = {
    has_previous_page: start > 0,
    has_next_page: finish < items.length,
    start_cursor: encodeCursor(start),
    end_cursor: encodeCursor(finish),
    per_page: perPage,
  };
  return {
    data,
    pagination,
    meta: {
      api_version: "v4",
      mode: "fixture",
      simulated: true,
      external_requests: false,
      attempts: 1,
    },
  };
};

export const createFakeExternalServices = (): FakeExternalServices => {
  let nextMailId = 1;
  let nextWebhookId = 1;
  let planKey = "newsletter";
  const deliveries = new Map<string, number>();

  return {
    mailer: {
      async sendBroadcast() {
        const deliveryId = `demo-mail-${nextMailId++}`;
        deliveries.set(deliveryId, 0);
        return { deliveryId };
      },
      async advanceDelivery(deliveryId) {
        const currentIndex = deliveries.get(deliveryId);
        if (currentIndex === undefined) return "failed";
        const nextIndex = Math.min(
          currentIndex + 1,
          deliveryTimeline.length - 1,
        );
        deliveries.set(deliveryId, nextIndex);
        return deliveryTimeline[nextIndex];
      },
    },
    webhooks: {
      async dispatch() {
        return {
          deliveryId: `demo-webhook-${nextWebhookId++}`,
          simulated: true,
        };
      },
    },
    billing: {
      async getPlan() {
        return { key: planKey, status: "active" };
      },
      async startUpgrade(nextPlanKey) {
        planKey = nextPlanKey;
        return { status: "completed" };
      },
    },
    kit: {
      mode: "fixture",
      async getAccount() {
        return kitFixtures.account.account;
      },
      async listForms(input) {
        return fixturePage(
          kitFixtures.forms as unknown as KitFormRecord[],
          input,
        );
      },
      async listSubscribers(input) {
        return fixturePage(
          kitFixtures.subscribers as unknown as KitSubscriberRecord[],
          input,
        );
      },
      async listBroadcasts(input) {
        return fixturePage(
          kitFixtures.broadcasts as unknown as KitBroadcastRecord[],
          input,
        );
      },
    },
  };
};
