import type {
  Broadcast,
  BroadcastAnalyticsSummary,
  BroadcastPerformance,
} from "@/lib/api";

const workspaceId = "demo-workspace";

export const DEMO_BROADCASTS: Broadcast[] = [
  {
    id: "demo-broadcast-1",
    workspace_id: workspaceId,
    name: "The small systems that compound",
    subject: "The small systems that compound",
    preview_text: "A practical growth loop for independent creators.",
    from_name: "Alex Morgan",
    from_email: "alex@example.test",
    status: "sent",
    document: { type: "doc", content: [] },
    sent_at: "2026-07-02T16:00:00.000Z",
    created_at: "2026-07-02T15:00:00.000Z",
    updated_at: "2026-07-02T16:00:00.000Z",
    metrics: { sent_count: 4_204, open_rate: 0.487, click_rate: 0.083 },
    audience: { type: "all_active", label: "All subscribers" },
  },
  {
    id: "demo-broadcast-2",
    workspace_id: workspaceId,
    name: "What 100 creator interviews taught us",
    subject: "What 100 creator interviews taught us",
    preview_text: "The patterns that showed up again and again.",
    from_name: "Alex Morgan",
    from_email: "alex@example.test",
    status: "sent",
    document: { type: "doc", content: [] },
    sent_at: "2026-06-25T16:00:00.000Z",
    created_at: "2026-06-25T15:00:00.000Z",
    updated_at: "2026-06-25T16:00:00.000Z",
    metrics: { sent_count: 4_058, open_rate: 0.451, click_rate: 0.071 },
    audience: { type: "segment", id: "engaged", label: "Engaged readers" },
  },
  {
    id: "demo-broadcast-3",
    workspace_id: workspaceId,
    name: "A practical guide to your first 1,000 readers",
    subject: "A practical guide to your first 1,000 readers",
    preview_text: "A repeatable approach to early audience growth.",
    from_name: "Alex Morgan",
    from_email: "alex@example.test",
    status: "sent",
    document: { type: "doc", content: [] },
    sent_at: "2026-06-18T16:00:00.000Z",
    created_at: "2026-06-18T15:00:00.000Z",
    updated_at: "2026-06-18T16:00:00.000Z",
    metrics: { sent_count: 3_914, open_rate: 0.436, click_rate: 0.064 },
    audience: { type: "tag", id: "newsletter", label: "Newsletter" },
  },
];

export const DEMO_BROADCAST_SUMMARY: BroadcastAnalyticsSummary = {
  range: {
    start: "2026-06-04",
    end: "2026-07-03",
    days: 30,
  },
  current: {
    sent: 3,
    open_rate: 0.458,
    click_rate: 0.073,
    revenue_cents: 248_600,
  },
  previous: {
    sent: 2,
    open_rate: 0.421,
    click_rate: 0.061,
    revenue_cents: 191_400,
  },
  currency: "USD",
};

export const DEMO_LATEST_BROADCAST_PERFORMANCE: BroadcastPerformance = {
  id: "demo-broadcast-1",
  subject: "The small systems that compound",
  sent_at: "2026-07-02T16:00:00.000Z",
  delivered: 4_204,
  opened: 2_047,
  clicked: 349,
  unsubscribed: 8,
};
