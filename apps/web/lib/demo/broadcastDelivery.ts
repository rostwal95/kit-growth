import type { Broadcast, Subscriber } from "@/lib/api";
import type { DemoState } from "@/lib/demo/seed";

export type DemoBroadcastSchedule = {
  runAt: string;
  content: Pick<
    Broadcast,
    "subject" | "document" | "from_name" | "from_email" | "preview_text"
  >;
  recipients: Pick<Subscriber, "id" | "email">[];
  renderedHtml?: string;
};

export function demoBroadcastSchedule(
  broadcast: Broadcast,
  runAt: string,
  recipients: Subscriber[],
  renderedHtml: string,
): DemoBroadcastSchedule {
  const { subject, document, from_name, from_email, preview_text } = broadcast;
  return {
    runAt,
    content: { subject, document, from_name, from_email, preview_text },
    recipients: recipients.map(({ id, email }) => ({ id, email })),
    renderedHtml,
  };
}

export function hasDueDemoBroadcast(state: DemoState, now: number) {
  return Object.values(state.broadcastSchedules ?? {}).some(
    (schedule) => Date.parse(schedule.runAt) <= now,
  );
}

export function processDueDemoBroadcasts(
  state: DemoState,
  now: number,
): DemoState {
  if (!hasDueDemoBroadcast(state, now)) return state;

  const schedules = { ...state.broadcastSchedules };
  const subscribers = new Map(
    state.subscribers.map((subscriber) => [subscriber.id, subscriber]),
  );
  const timestamp = new Date(now).toISOString();
  return {
    ...state,
    updatedAt: timestamp,
    broadcastSchedules: schedules,
    broadcasts: state.broadcasts.map((broadcast) => {
      const schedule = schedules[broadcast.id];
      if (!schedule || Date.parse(schedule.runAt) > now) return broadcast;

      delete schedules[broadcast.id];
      const sent = schedule.recipients.filter(({ id, email }) => {
        const subscriber = subscribers.get(id);
        return subscriber?.status === "active" && subscriber.email === email;
      }).length;
      return {
        ...broadcast,
        ...schedule.content,
        status: sent ? "sent" : "failed",
        sent_at: sent ? timestamp : null,
        updated_at: timestamp,
        rendered_html: schedule.renderedHtml ?? null,
        metrics: { ...broadcast.metrics, sent_count: sent },
      };
    }),
  };
}
