import type {
  BroadcastAudience,
  SegmentRule,
  SegmentRules,
  Subscriber,
} from "@/lib/api";
import type { DemoState } from "@/lib/demo/seed";

// The fixture has aggregate tag counts, so assign memberships deterministically
// across its original subscriber IDs. Later records enter tags only if assigned.
export const demoSubscriberTags = (
  state: DemoState,
  subscriber: Subscriber,
) => {
  const position = /^demo-subscriber-(\d+)$/.exec(subscriber.id)?.[1];
  if (!position) return [];
  const index = Number(position) - 1;
  return state.tags.filter(
    (tag, tagIndex) =>
      (index + tagIndex * 907) % 4_286 < (tag.subscriber_count ?? 0),
  );
};

type MatchSubscriber = (subscriber: Subscriber) => boolean;

const textRule = (value: string, operator: string, expected: string) => {
  if (operator === "equals") return value === expected;
  const text = value.toLowerCase();
  const query = expected.toLowerCase();
  if (operator === "contains") return text.includes(query);
  if (operator === "starts_with") return text.startsWith(query);
  return text.endsWith(query);
};

const buildDemoRule = (
  state: DemoState,
  rule: SegmentRule,
): MatchSubscriber | null => {
  const { field, op, value } = rule;
  const expected = String(value ?? "").trim();
  if (!expected) return null;

  if (field === "tag" && ["in", "equals", "contains"].includes(op)) {
    const values = (Array.isArray(value) ? value : [value])
      .flatMap((entry) => String(entry).split(","))
      .map((entry) => entry.trim().toLowerCase());
    const tags = state.tags.filter(
      (tag) =>
        values.includes(tag.id.toLowerCase()) ||
        values.includes(tag.name.toLowerCase()),
    );
    if (!tags.length) return null;
    return (subscriber) =>
      demoSubscriberTags(state, subscriber).some((tag) => tags.includes(tag));
  }

  if (field === "status" && op === "equals")
    return (subscriber) => subscriber.status === expected;
  if (
    field === "open_count" &&
    op === "greater_than" &&
    Number.isFinite(Number(expected))
  ) {
    return (subscriber) => (subscriber.open_count ?? 0) > Number(expected);
  }
  if (["created_at", "last_opened_at", "last_clicked_at"].includes(field)) {
    const target = Date.parse(expected);
    if (!Number.isFinite(target) || !["gte", "lte", "equals"].includes(op))
      return null;
    const dateField = field as
      "created_at" | "last_opened_at" | "last_clicked_at";
    return (subscriber) => {
      const actual = Date.parse(subscriber[dateField] ?? "");
      if (op === "gte") return actual >= target;
      if (op === "lte") return actual <= target;
      return actual === target;
    };
  }

  if (
    ["email", "first_name", "last_name", "location", "signup_source"].includes(
      field,
    ) &&
    ["contains", "equals", "starts_with", "ends_with"].includes(op)
  ) {
    if (field === "location") {
      return (subscriber) =>
        textRule(
          String(subscriber.custom_fields?.location ?? ""),
          op,
          expected,
        );
    }
    const textField = field as
      "email" | "first_name" | "last_name" | "signup_source";
    return (subscriber) => textRule(subscriber[textField] ?? "", op, expected);
  }
  return null;
};

export const demoSegmentMatches = (
  state: DemoState,
  rules?: SegmentRules,
): MatchSubscriber => {
  if (
    !Array.isArray(rules?.children) ||
    !rules.children.length ||
    !["and", "or"].includes(rules.op)
  )
    return () => false;
  const matches = rules.children.map((rule) => buildDemoRule(state, rule));
  if (matches.some((match) => match === null)) return () => false;
  return (subscriber) =>
    rules.op === "and"
      ? matches.every((match) => match?.(subscriber))
      : matches.some((match) => match?.(subscriber));
};

export const resolveDemoBroadcastAudience = (
  state: DemoState,
  audience: BroadcastAudience,
) => {
  const active = state.subscribers.filter(
    (subscriber) => subscriber.status === "active",
  );
  if (audience.type === "all_active" && !("id" in audience))
    return {
      audience: { type: "all_active", label: "All active subscribers" },
      recipients: active,
    };

  if (audience.type === "tag") {
    const tag = state.tags.find(
      (item) => item.id === audience.id || item.name === audience.id,
    );
    if (tag) {
      return {
        audience: { type: "tag", id: tag.id, label: `Tag: ${tag.name}` },
        recipients: active.filter((subscriber) =>
          demoSubscriberTags(state, subscriber).includes(tag),
        ),
      };
    }
  }
  if (audience.type === "segment") {
    const segment = state.segments.find((item) => item.id === audience.id);
    if (segment) {
      return {
        audience: {
          type: "segment",
          id: segment.id,
          label: `Segment: ${segment.name}`,
        },
        recipients: active.filter(demoSegmentMatches(state, segment.rules)),
      };
    }
  }
  throw new Error(
    "Choose all active subscribers, an available tag, or an available segment.",
  );
};
