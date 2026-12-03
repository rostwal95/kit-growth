import { api, broadcastSendKey } from "@/lib/api";
import {
  getDemoState,
  recordDemoExperimentExposure,
  resetDemoState,
  updateDemoState,
} from "@/lib/demo/store";
import { getAppRuntime } from "@/lib/runtime";
import type {
  AppServices,
  ActivationExperimentRepository,
  AudienceOrganizationRepository,
  BroadcastRepository,
  CreatorProfileRepository,
  DashboardRepository,
  DemoSessionRepository,
  GrowthContentRepository,
  GrowthRepository,
  IntegrationRepository,
  MediaRepository,
  PortfolioSimulationRepository,
  RecommendationRepository,
  SequenceRepository,
  SubscriberRepository,
  TemplateRepository,
  NotificationRepository,
  WebhookEndpointRepository,
  WorkspaceSettingsRepository,
} from "@/lib/services/contracts";
import { createFakeExternalServices } from "@/lib/services/fakes";
import { buildDemoCommandCenter } from "@/lib/demo/growth";
import { DEMO_BROADCAST_SUMMARY, DEMO_LATEST_BROADCAST_PERFORMANCE } from "@/lib/demo/broadcasts";
import { demoSegmentMatches, demoSubscriberTags } from "@/lib/demo/broadcastAudience";
import { demoBroadcastSchedule, hasDueDemoBroadcast, processDueDemoBroadcasts } from "@/lib/demo/broadcastDelivery";
import { BroadcastReviewChangedError, demoBroadcastReview } from "@/lib/demo/broadcastReview";
import type { DemoState } from "@/lib/demo/seed";
import type {
  CreatorProfileData,
  Broadcast,
  Form,
  GrowContentReport,
  LandingPage,
  Segment,
  Sequence,
  Subscriber,
  Tag,
  Template,
  WebhookEndpoint,
} from "@/lib/api";

const apiDashboardRepository: DashboardRepository = {
  getDashboard: () => api.getDashboard(),
};

const demoBroadcastReviews = new Map<string, { revision: string; fingerprint: string }>();

const demoSessionRepository: DemoSessionRepository = {
  getState: getDemoState,
  reset() {
    demoBroadcastReviews.clear();
    return resetDemoState();
  },
};

const demoDashboardRepository: DashboardRepository = {
  async getDashboard() {
    const state = await demoSessionRepository.getState();
    const captures = [...state.forms, ...state.landingPages];
    return {
      ...state.dashboard,
      activation: {
        capture_created: captures.length > 0,
        capture_published: captures.some((capture) => capture.status === "published"),
        history_available: true,
      },
    };
  },
};

const apiActivationExperimentRepository: ActivationExperimentRepository = {
  assign: () => api.assignExperiment("activation-checklist-v1"),
  recordExposure: (assignmentId) =>
    api.recordExperimentExposure("activation-checklist-v1", assignmentId),
  getReadout: () => api.getExperimentReadout("activation-checklist-v1"),
};

const demoActivationExperimentRepository: ActivationExperimentRepository = {
  async assign() {
    const state = await demoSessionRepository.getState();
    return state.activationExperiment;
  },
  recordExposure: recordDemoExperimentExposure,
  async getReadout() {
    const state = await demoSessionRepository.getState();
    return state.activationReadout;
  },
};

const apiGrowthRepository: GrowthRepository = {
  getCommandCenter: ({ scenario, range }) =>
    api.getGrowthCommandCenter(scenario, range),
};

const apiKitProvider = {
  mode: "fixture" as const,
  getAccount: () => api.getKitAccount(),
  listForms: (input?: { after?: string; before?: string; perPage?: number }) =>
    api.getKitForms(input),
  listSubscribers: (input?: {
    after?: string;
    before?: string;
    perPage?: number;
  }) => api.getKitSubscribers(input),
  listBroadcasts: (input?: {
    after?: string;
    before?: string;
    perPage?: number;
  }) => api.getKitBroadcasts(input),
};

const demoGrowthRepository: GrowthRepository = {
  async getCommandCenter({ scenario, range }) {
    const state = await demoSessionRepository.getState();
    return buildDemoCommandCenter(state, scenario, range);
  },
};

const apiWorkspaceSettingsRepository: WorkspaceSettingsRepository = {
  get: () => api.getSettings(),
  update: (settings) => api.updateSettings(settings),
};

const demoWorkspaceSettingsRepository: WorkspaceSettingsRepository = {
  async get() {
    return (await demoSessionRepository.getState()).workspaceSettings;
  },
  async update(settings) {
    await updateDemoState((state) => ({
      ...state,
      updatedAt: new Date(Date.parse(state.updatedAt) + 1_000).toISOString(),
      workspaceSettings: settings,
    }));
    return settings;
  },
};

const nextDemoTimestamp = (state: DemoState) =>
  new Date(Date.parse(state.updatedAt) + 1_000).toISOString();

const apiTemplateRepository: TemplateRepository = {
  list: (input = {}) => api.getTemplates({ type: input.type, q: input.query }),
  get: (id) => api.getTemplate(id),
  create: (input) => api.createTemplate(input),
};

const demoTemplateRepository: TemplateRepository = {
  async list(input = {}) {
    const templates = (await demoSessionRepository.getState()).templates;
    const query = input.query?.trim().toLowerCase();
    return templates.filter((template) => {
      if (input.type && template.type !== input.type) return false;
      if (query && !template.name.toLowerCase().includes(query)) return false;
      return true;
    });
  },
  async get(id) {
    const template = (await demoSessionRepository.getState()).templates.find(
      (item) => item.id === id,
    );
    if (!template) throw new Error("Template not found");
    return template;
  },
  async create(input) {
    let created: Template | null = null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      created = {
        id: `demo-template-local-${state.templates.length + 1}`,
        workspace_id: "demo-workspace",
        ...input,
        created_at: timestamp,
      };
      return {
        ...state,
        updatedAt: timestamp,
        templates: [...state.templates, created!],
      };
    });
    return created!;
  },
};

const apiBroadcastRepository: BroadcastRepository = {
  list: () => api.getBroadcasts(),
  getSummary: () => api.getBroadcastSummary(),
  getLatestPerformance: () => api.getLatestBroadcastPerformance(),
  get: (id) => api.getBroadcast(id),
  create: (input) => api.createBroadcast(input),
  update: (id, input) => api.updateBroadcast(id, input),
  delete: (id) => api.deleteBroadcast(id),
  review: (id, audience) => api.reviewBroadcast(id, audience),
  send: (id, input) => api.sendBroadcast(id, input),
};

async function getDemoBroadcastState(): Promise<DemoState> {
  const state = await demoSessionRepository.getState();
  const now = Date.now();
  return hasDueDemoBroadcast(state, now)
    ? updateDemoState((stored) => processDueDemoBroadcasts(stored, now))
    : state;
}

const demoBroadcastRepository: BroadcastRepository = {
  async list() {
    return (await getDemoBroadcastState()).broadcasts;
  },
  async getSummary() {
    return DEMO_BROADCAST_SUMMARY;
  },
  async getLatestPerformance() {
    const latest = (await getDemoBroadcastState()).broadcasts
      .filter((item) => item.id.startsWith("demo-broadcast-local-") && item.status === "sent")
      .sort((left, right) => Date.parse(right.sent_at ?? "") - Date.parse(left.sent_at ?? ""))[0];
    return latest ? {
      id: latest.id,
      subject: latest.subject,
      sent_at: latest.sent_at,
      delivered: latest.metrics?.sent_count ?? 0,
      opened: 0,
      clicked: 0,
      unsubscribed: 0,
    } : DEMO_LATEST_BROADCAST_PERFORMANCE;
  },
  async get(id) {
    const broadcast = (await getDemoBroadcastState()).broadcasts.find(
      (item) => item.id === id,
    );
    if (!broadcast) throw new Error("Broadcast not found");
    return broadcast;
  },
  async create(input) {
    if ((input.status && input.status !== "draft") || input.scheduled_for || input.sent_at) {
      throw new Error("Use the broadcast approval action to send or schedule a message.");
    }
    let created: Broadcast | null = null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      created = {
        id: `demo-broadcast-local-${crypto.randomUUID()}`,
        workspace_id: "demo-workspace",
        name: input.name,
        subject: input.subject,
        preview_text: input.preview_text ?? null,
        from_name: input.from_name ?? "Alex Morgan",
        from_email: input.from_email ?? "alex@example.test",
        status: "draft",
        document: input.document ?? { type: "doc", content: [] },
        scheduled_for: null,
        sent_at: null,
        created_at: timestamp,
        updated_at: timestamp,
      };
      return {
        ...state,
        updatedAt: timestamp,
        broadcasts: [created!, ...state.broadcasts],
      };
    });
    return created!;
  },
  async update(id, input) {
    const { status, scheduled_for, sent_at, ...editableFields } = input;
    if ((status && status !== "draft") || scheduled_for || sent_at) {
      throw new Error("Use the broadcast approval action to send or schedule a message.");
    }
    let updated: Broadcast | null = null;
    await updateDemoState((stored) => {
      const state = processDueDemoBroadcasts(stored, Date.now());
      const current = state.broadcasts.find((item) => item.id === id);
      if (!current) throw new Error("Broadcast not found");
      const cancelling = current.status === "scheduled" && status === "draft" &&
        Object.keys(editableFields).length === 0;
      if (current.status !== "draft" && !cancelling) {
        throw new Error("Cancel the schedule before editing a broadcast.");
      }
      const schedules = { ...state.broadcastSchedules };
      delete schedules[id];
      const timestamp = nextDemoTimestamp(state);
      updated = {
        ...current,
        ...editableFields,
        status: "draft",
        scheduled_for: null,
        updated_at: timestamp,
        ...(cancelling ? { audience: undefined } : {}),
      };
      return {
        ...state,
        updatedAt: timestamp,
        broadcastSchedules: schedules,
        broadcasts: state.broadcasts.map((item) =>
          item.id === id ? updated! : item,
        ),
      };
    });
    return updated!;
  },
  async delete(id) {
    await updateDemoState((stored) => {
      const state = processDueDemoBroadcasts(stored, Date.now());
      const broadcast = state.broadcasts.find((item) => item.id === id);
      if (broadcast && broadcast.status !== "draft") {
        throw new Error("Only drafts can be deleted.");
      }
      return {
        ...state,
        updatedAt: nextDemoTimestamp(state),
        broadcasts: state.broadcasts.filter((item) => item.id !== id),
      };
    });
  },
  async review(id, audience) {
    const snapshot = demoBroadcastReview(await getDemoBroadcastState(), id, audience);
    const previous = demoBroadcastReviews.get(id);
    if (previous?.fingerprint === snapshot.fingerprint) {
      return { ...snapshot.review, revision: previous.revision };
    }
    const revision = crypto.randomUUID();
    demoBroadcastReviews.delete(id);
    demoBroadcastReviews.set(id, { revision, fingerprint: snapshot.fingerprint });
    const oldest = demoBroadcastReviews.keys().next().value;
    if (demoBroadcastReviews.size > 8 && oldest) demoBroadcastReviews.delete(oldest);
    return { ...snapshot.review, revision };
  },
  async send(id, { audience, reviewRevision, scheduledFor, idempotencyKey = broadcastSendKey(id, audience, reviewRevision, scheduledFor) }) {
    if (!idempotencyKey.trim()) throw new Error("Idempotency key is required.");
    const now = Date.now();
    const runAt = scheduledFor === undefined ? null : Date.parse(scheduledFor);
    if (runAt !== null && (!Number.isFinite(runAt) || !/(?:Z|[+-]\d{2}:\d{2})$/.test(scheduledFor ?? ""))) {
      throw new Error("Choose a valid send time with a time zone.");
    }
    const schedule = runAt === null ? null : new Date(runAt).toISOString();
    const key = `key:${idempotencyKey.trim()}`;
    const fingerprint = broadcastSendKey(id, audience, reviewRevision, schedule ?? undefined);
    const updated = await updateDemoState((stored) => {
      const state = processDueDemoBroadcasts(stored, now);
      const previous = state.broadcastSends?.[key];
      if (previous) {
        if (previous.fingerprint !== fingerprint) {
          throw new Error("Idempotency key was used for a different request.");
        }
        return state;
      }

      if (runAt !== null && runAt <= now) throw new Error("Choose a future send time.");
      const snapshot = demoBroadcastReview(state, id, audience);
      const approved = demoBroadcastReviews.get(id);
      if (!reviewRevision) throw new Error("Review the broadcast and audience before sending.");
      if (approved?.revision !== reviewRevision || approved.fingerprint !== snapshot.fingerprint) {
        throw new BroadcastReviewChangedError();
      }
      const { broadcast, review, selected } = snapshot;
      const totalRecipients = selected.recipients.length;
      if (!totalRecipients) throw new Error("No active subscribers to send to.");

      const timestamp = nextDemoTimestamp(state);
      return {
        ...state,
        updatedAt: timestamp,
        ...(schedule ? {
          broadcastSchedules: {
            ...state.broadcastSchedules,
            [id]: demoBroadcastSchedule(broadcast, schedule, selected.recipients, review.html),
          },
        } : {}),
        broadcasts: state.broadcasts.map((item) => item.id === id ? {
          ...item,
          status: schedule ? "scheduled" : "sent",
          scheduled_for: schedule,
          sent_at: schedule ? null : timestamp,
          updated_at: timestamp,
          rendered_html: schedule ? null : review.html,
          audience: selected.audience,
          metrics: { ...item.metrics, sent_count: schedule ? 0 : totalRecipients },
        } : item),
        broadcastSends: {
          ...state.broadcastSends,
          [key]: {
            fingerprint,
            result: {
              data: {
                broadcast_id: id,
                send_batch_id: schedule ? `demo-send-${crypto.randomUUID()}` : `demo-send-${id}`,
                total_recipients: totalRecipients,
                ...(schedule ? { scheduled_for: schedule } : {}),
              },
            },
          },
        },
      };
    });
    return updated.broadcastSends![key].result;
  },
};

const apiSequenceRepository: SequenceRepository = {
  list: () => api.getSequences(),
  get: (id) => api.getSequence(id),
  create: (input) => api.createSequence(input),
  update: (id, input) => api.updateSequence(id, input),
  delete: (id) => api.deleteSequence(id),
};

const demoSequenceRepository: SequenceRepository = {
  async list() {
    return (await demoSessionRepository.getState()).sequences;
  },
  async get(id) {
    const sequence = (await demoSessionRepository.getState()).sequences.find(
      (item) => item.id === id,
    );
    if (!sequence) throw new Error("Sequence not found");
    return sequence;
  },
  async create(input) {
    let created: Sequence | null = null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      created = {
        id: `demo-sequence-local-${state.sequences.length + 1}`,
        workspace_id: "demo-workspace",
        name: input.name,
        status: input.status ?? "draft",
        steps: input.steps ?? [],
        created_at: timestamp,
      };
      return {
        ...state,
        updatedAt: timestamp,
        sequences: [...state.sequences, created!],
      };
    });
    return created!;
  },
  async update(id, input) {
    let updated: Sequence | null = null;
    await updateDemoState((state) => {
      const current = state.sequences.find((item) => item.id === id);
      if (!current) throw new Error("Sequence not found");
      const timestamp = nextDemoTimestamp(state);
      updated = { ...current, ...input, id };
      return {
        ...state,
        updatedAt: timestamp,
        sequences: state.sequences.map((item) =>
          item.id === id ? updated! : item,
        ),
      };
    });
    return updated!;
  },
  async delete(id) {
    await updateDemoState((state) => ({
      ...state,
      updatedAt: nextDemoTimestamp(state),
      sequences: state.sequences.filter((item) => item.id !== id),
    }));
  },
};

const apiIntegrationRepository: IntegrationRepository = {
  list: () => api.getIntegrations(),
  connect: (provider) => api.connectIntegration(provider),
  delete: (id) => api.deleteIntegration(id),
};

const demoIntegrationRepository: IntegrationRepository = {
  async list() {
    return (await demoSessionRepository.getState()).integrations;
  },
  async connect(provider) {
    let connected = null as DemoState["integrations"][number] | null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      const current = state.integrations.find(
        (item) => item.provider === provider,
      );
      connected = {
        id: current?.id ?? `demo-integration-${provider}`,
        workspace_id: "demo-workspace",
        provider,
        status: "connected",
        meta: { simulated: true, external_requests: false },
        connected_at: timestamp,
      };
      return {
        ...state,
        updatedAt: timestamp,
        integrations: [
          ...state.integrations.filter((item) => item.provider !== provider),
          connected!,
        ],
      };
    });
    return connected!;
  },
  async delete(id) {
    await updateDemoState((state) => ({
      ...state,
      updatedAt: nextDemoTimestamp(state),
      integrations: state.integrations.filter((item) => item.id !== id),
    }));
  },
};

const apiWebhookEndpointRepository: WebhookEndpointRepository = {
  list: () => api.getWebhookEndpoints(),
  create: (input) => api.createWebhookEndpoint(input),
  delete: (id) => api.deleteWebhookEndpoint(id),
};

const demoWebhookEndpointRepository: WebhookEndpointRepository = {
  async list() {
    return (await demoSessionRepository.getState()).webhookEndpoints;
  },
  async create(input) {
    let created: WebhookEndpoint | null = null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      created = {
        id: `demo-webhook-local-${state.webhookEndpoints.length + 1}`,
        workspace_id: "demo-workspace",
        url: input.url,
        events: input.events,
        status: input.status ?? "active",
        secret_preview: "demo…only",
        created_at: timestamp,
      };
      return {
        ...state,
        updatedAt: timestamp,
        webhookEndpoints: [...state.webhookEndpoints, created!],
      };
    });
    return created!;
  },
  async delete(id) {
    await updateDemoState((state) => ({
      ...state,
      updatedAt: nextDemoTimestamp(state),
      webhookEndpoints: state.webhookEndpoints.filter((item) => item.id !== id),
    }));
  },
};

const apiAudienceOrganizationRepository: AudienceOrganizationRepository = {
  listTags: () => api.getTags(),
  createTag: (input) => api.createTag(input),
  listSegments: () => api.getSegments(),
  createSegment: (input) => api.createSegment(input),
  previewSegmentRules: (rules) => api.previewSegmentRules(rules),
};

const demoAudienceOrganizationRepository: AudienceOrganizationRepository = {
  async listTags() {
    return (await demoSessionRepository.getState()).tags;
  },
  async createTag(input) {
    let created: Tag | null = null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      created = {
        id: `demo-tag-local-${state.tags.length + 1}`,
        workspace_id: "demo-workspace",
        name: input.name,
        color: input.color ?? null,
        subscriber_count: 0,
        created_at: timestamp,
      };
      return {
        ...state,
        updatedAt: timestamp,
        tags: [...state.tags, created!],
      };
    });
    return created!;
  },
  async listSegments() {
    const state = await demoSessionRepository.getState();
    return state.segments.map((segment) => ({
      ...segment,
      estimated_count: state.subscribers.filter(demoSegmentMatches(state, segment.rules)).length,
    }));
  },
  async createSegment(input) {
    let created: Segment | null = null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      const estimatedCount = state.subscribers.filter(demoSegmentMatches(state, input.rules)).length;
      created = {
        id: `demo-segment-local-${state.segments.length + 1}`,
        workspace_id: "demo-workspace",
        name: input.name,
        rules: input.rules,
        estimated_count: estimatedCount,
        created_at: timestamp,
        updated_at: timestamp,
      };
      return {
        ...state,
        updatedAt: timestamp,
        segments: [...state.segments, created!],
      };
    });
    return created!;
  },
  async previewSegmentRules(rules) {
    const state = await demoSessionRepository.getState();
    return {
      estimated_count: state.subscribers.filter(demoSegmentMatches(state, rules)).length,
    };
  },
};

const apiNotificationRepository: NotificationRepository = {
  list: () => api.getNotifications(),
  markRead: (id, read = true) => api.markNotificationRead(id, read),
  clear: () => api.clearNotifications(),
};

const demoNotificationRepository: NotificationRepository = {
  async list() {
    return (await demoSessionRepository.getState()).notifications;
  },
  async markRead(id, read = true) {
    let updated = null as DemoState["notifications"][number] | null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      const current = state.notifications.find((item) => item.id === id);
      if (!current) throw new Error("Notification not found");
      updated = { ...current, read_at: read ? timestamp : null };
      return {
        ...state,
        updatedAt: timestamp,
        notifications: state.notifications.map((item) =>
          item.id === id ? updated! : item,
        ),
      };
    });
    return updated!;
  },
  async clear() {
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      return {
        ...state,
        updatedAt: timestamp,
        notifications: state.notifications.map((item) => ({
          ...item,
          read_at: item.read_at ?? timestamp,
        })),
      };
    });
  },
};

const apiGrowthContentRepository: GrowthContentRepository = {
  getReport: (input = {}) => api.getGrowContent(input),
  getContentReport: (type, id, input = {}) =>
    type === "form"
      ? api.getFormReports(id, input)
      : api.getLandingPageReports(id, input),
  createForm: (input) => api.createForm(input),
  getForm: (id) => api.getForm(id),
  updateForm: (id, input) => api.updateForm(id, input),
  publishForm: (id) => api.publishForm(id),
  unpublishForm: (id) => api.unpublishForm(id),
  deleteForm: (id) => api.deleteForm(id),
  submitForm: (id, input) => api.submitForm(id, input),
  createLandingPage: (input) => api.createLandingPage(input),
  getLandingPage: (id) => api.getLandingPage(id),
  updateLandingPage: (id, input) => api.updateLandingPage(id, input),
  publishLandingPage: (id) => api.publishLandingPage(id),
  unpublishLandingPage: (id) => api.unpublishLandingPage(id),
  deleteLandingPage: (id) => api.deleteLandingPage(id),
  submitLandingPage: (id, input) => api.submitLandingPage(id, input),
};

const updateGrowthItem = (
  report: GrowContentReport,
  id: string,
  updates: Partial<GrowContentReport["items"][number]>,
) => ({
  ...report,
  items: report.items.map((item) =>
    item.id === id ? { ...item, ...updates } : item,
  ),
});

const demoGrowthContentRepository: GrowthContentRepository = {
  async getReport(input = {}) {
    const source = (await demoSessionRepository.getState()).growthContent;
    const startTime = input.start ? Date.parse(input.start) : null;
    const endTime = input.end ? Date.parse(input.end) + 86_399_999 : null;
    const series = source.series.filter((point) => {
      const day = Date.parse(point.day);
      if (startTime !== null && day < startTime) return false;
      if (endTime !== null && day > endTime) return false;
      return true;
    });
    const items = input.type
      ? source.items.filter((item) => item.type === input.type)
      : source.items;
    const total = items.reduce((sum, item) => sum + item.subscribers, 0);
    return {
      ...source,
      range: {
        start: series[0]?.day ?? input.start ?? source.range.start,
        end: series[series.length - 1]?.day ?? input.end ?? source.range.end,
        days: series.length || input.range || source.range.days,
      },
      totals: input.type
        ? {
            today: Math.min(source.totals.today, total),
            last_7_days: Math.min(source.totals.last_7_days, total),
            last_30_days: Math.min(source.totals.last_30_days, total),
            total,
          }
        : source.totals,
      series,
      items,
    };
  },
  async getContentReport(type, id, input = {}) {
    const state = await demoSessionRepository.getState();
    const item = state.growthContent.items.find(
      (candidate) => candidate.id === id && candidate.type === type,
    );
    if (!item) throw new Error("Growth content not found");
    const start = input.start ?? state.growthContent.range.start;
    const end = input.end ?? state.growthContent.range.end;
    const startTime = Date.parse(start);
    const endTime = Date.parse(end) + 86_399_999;
    const totalSubscribers = Math.max(
      1,
      state.growthContent.items.reduce(
        (sum, candidate) => sum + candidate.subscribers,
        0,
      ),
    );
    const share = item.subscribers / totalSubscribers;
    const series = state.growthContent.series
      .filter((point) => {
        const day = Date.parse(point.day);
        return day >= startTime && day <= endTime;
      })
      .map((point) => {
        const visitors = Math.round(point.visitors * share);
        const subscribers = Math.round(point.subscribers * share);
        return {
          day: point.day,
          visitors,
          subscribers,
          conversion_rate: visitors ? (subscribers / visitors) * 100 : 0,
        };
      });
    const visitors = series.reduce((sum, point) => sum + point.visitors, 0);
    const subscribers = series.reduce(
      (sum, point) => sum + point.subscribers,
      0,
    );
    return {
      range: { start, end, days: series.length },
      totals: {
        visitors,
        subscribers,
        conversion_rate: visitors ? (subscribers / visitors) * 100 : 0,
      },
      series,
      referrers: [
        { label: "Direct", value: Math.round(visitors * 0.52) },
        { label: "Newsletter", value: Math.round(visitors * 0.31) },
        { label: "Recommendations", value: Math.round(visitors * 0.17) },
      ],
      utm: {
        source: [
          { label: "newsletter", value: Math.round(visitors * 0.6) },
          { label: "creator-network", value: Math.round(visitors * 0.4) },
        ],
        medium: [],
        campaign: [],
        term: [],
        content: [],
      },
    };
  },
  async createForm(input) {
    let created: Form | null = null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      created = {
        id: `demo-form-local-${crypto.randomUUID()}`,
        workspace_id: state.dashboard.workspace.id,
        name: input.name,
        status: input.status ?? "draft",
        display_mode: input.display_mode,
        settings: input.settings ?? {},
        public_url: null,
        published_at: input.published_at ?? null,
        created_at: timestamp,
        updated_at: timestamp,
        document: input.document,
      };
      return {
        ...state,
        updatedAt: timestamp,
        forms: [...state.forms, created!],
        growthContent: {
          ...state.growthContent,
          items: [
            ...state.growthContent.items,
            {
              id: created!.id,
              type: "form" as const,
              name: created!.name,
              status: created!.status,
              display_mode: created!.display_mode,
              updated_at: timestamp,
              subscribers: 0,
              visitors: 0,
              conversion_rate: 0,
            },
          ],
        },
      };
    });
    return created!;
  },
  async getForm(id) {
    const form = (await demoSessionRepository.getState()).forms.find(
      (item) => item.id === id,
    );
    if (!form) throw new Error("Form not found");
    return form;
  },
  async updateForm(id, input) {
    let updated: Form | null = null;
    await updateDemoState((state) => {
      const current = state.forms.find((form) => form.id === id);
      if (!current) throw new Error("Form not found");
      const timestamp = nextDemoTimestamp(state);
      updated = { ...current, ...input, id, updated_at: timestamp };
      return {
        ...state,
        updatedAt: timestamp,
        forms: state.forms.map((form) => (form.id === id ? updated! : form)),
        growthContent: updateGrowthItem(state.growthContent, id, {
          name: updated!.name,
          status: updated!.status,
          display_mode: updated!.display_mode,
          updated_at: timestamp,
        }),
      };
    });
    return updated!;
  },
  async publishForm(id) {
    const state = await demoSessionRepository.getState();
    const timestamp = nextDemoTimestamp(state);
    return this.updateForm(id, {
      status: "published",
      published_at: timestamp,
    });
  },
  async unpublishForm(id) {
    return this.updateForm(id, { status: "draft" });
  },
  async deleteForm(id) {
    await updateDemoState((state) => ({
      ...state,
      updatedAt: nextDemoTimestamp(state),
      forms: state.forms.filter((form) => form.id !== id),
      growthContent: {
        ...state.growthContent,
        items: state.growthContent.items.filter((item) => item.id !== id),
      },
    }));
  },
  async submitForm(id, input) {
    const subscriber = await recordDemoCaptureSignup("form", id, input);
    return {
      id: `demo-submission-${id}-${subscriber.id}`,
      form_id: id,
      subscriber_id: subscriber.id,
    };
  },
  async createLandingPage(input) {
    let created: LandingPage | null = null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      created = {
        id: `demo-page-local-${crypto.randomUUID()}`,
        workspace_id: state.dashboard.workspace.id,
        name: input.name,
        status: input.status ?? "draft",
        slug: input.slug ?? null,
        settings: input.settings ?? {},
        public_url: null,
        published_at: input.published_at ?? null,
        created_at: timestamp,
        updated_at: timestamp,
        document: input.document,
        thank_you_document: input.thank_you_document,
      };
      return {
        ...state,
        updatedAt: timestamp,
        landingPages: [...state.landingPages, created!],
        growthContent: {
          ...state.growthContent,
          items: [
            ...state.growthContent.items,
            {
              id: created!.id,
              type: "landing_page" as const,
              name: created!.name,
              status: created!.status,
              updated_at: timestamp,
              subscribers: 0,
              visitors: 0,
              conversion_rate: 0,
            },
          ],
        },
      };
    });
    return created!;
  },
  async getLandingPage(id) {
    const page = (await demoSessionRepository.getState()).landingPages.find(
      (item) => item.id === id,
    );
    if (!page) throw new Error("Landing page not found");
    return page;
  },
  async updateLandingPage(id, input) {
    let updated: LandingPage | null = null;
    await updateDemoState((state) => {
      const current = state.landingPages.find((page) => page.id === id);
      if (!current) throw new Error("Landing page not found");
      const timestamp = nextDemoTimestamp(state);
      updated = { ...current, ...input, id, updated_at: timestamp };
      return {
        ...state,
        updatedAt: timestamp,
        landingPages: state.landingPages.map((page) =>
          page.id === id ? updated! : page,
        ),
        growthContent: updateGrowthItem(state.growthContent, id, {
          name: updated!.name,
          status: updated!.status,
          updated_at: timestamp,
        }),
      };
    });
    return updated!;
  },
  async publishLandingPage(id) {
    const state = await demoSessionRepository.getState();
    const timestamp = nextDemoTimestamp(state);
    return this.updateLandingPage(id, {
      status: "published",
      published_at: timestamp,
    });
  },
  async unpublishLandingPage(id) {
    return this.updateLandingPage(id, { status: "draft" });
  },
  async deleteLandingPage(id) {
    await updateDemoState((state) => ({
      ...state,
      updatedAt: nextDemoTimestamp(state),
      landingPages: state.landingPages.filter((page) => page.id !== id),
      growthContent: {
        ...state.growthContent,
        items: state.growthContent.items.filter((item) => item.id !== id),
      },
    }));
  },
  async submitLandingPage(id, input) {
    const subscriber = await recordDemoCaptureSignup("landing_page", id, input);
    return {
      id: `demo-submission-${id}-${subscriber.id}`,
      landing_page_id: id,
      subscriber_id: subscriber.id,
    };
  },
};

const apiMediaRepository: MediaRepository = {
  uploadImage: (file) => api.createMediaAsset({ file, kind: "image" }),
};

const demoMediaRepository: MediaRepository = {
  async uploadImage(file) {
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Unable to read this image."));
      reader.readAsDataURL(file);
    });
    return {
      id: `demo-media-${file.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`,
      workspace_id: "demo-workspace",
      kind: "image",
      url,
      thumbnail_url: url,
      meta: { name: file.name, size: file.size, simulated: true },
      created_at: "2026-07-04T00:00:00.000Z",
    };
  },
};

const apiSubscriberRepository: SubscriberRepository = {
  get: (id) => api.getSubscriber(id),
  list: (input = {}) =>
    api.getSubscribers({
      status: input.status,
      q: input.query,
      page: input.page,
      per_page: input.perPage,
      created_from: input.createdFrom,
      created_to: input.createdTo,
      never_engaged: input.neverEngaged,
    }),
  getAnalytics: (input = {}) => api.getSubscriberAnalytics(input),
  getTags: (id) => api.getSubscriberTags(id),
  getSegments: (id) => api.getSubscriberSegments(id),
  async getEmailHistory(id) {
    return (await api.getSubscriberEmailHistory(id, { per_page: 10 })).data;
  },
  getPurchases: (id) => api.getSubscriberPurchases(id),
  async create(input) {
    return (await api.createSubscriber(input)).subscriber;
  },
  importCsv: (file) => api.importSubscribers(file),
  bulk: (input) =>
    api.bulkSubscribers({
      action: input.action,
      subscriber_ids: input.subscriberIds,
    }),
  exportCsv: (input = {}) =>
    api.exportSubscribers({
      status: input.status,
      q: input.query,
      created_from: input.createdFrom,
      created_to: input.createdTo,
      source_type: input.sourceType,
      source_id: input.sourceId,
    }),
};

const apiCreatorProfileRepository: CreatorProfileRepository = {
  get: () => api.getCreatorProfile(),
  update: (profile) => api.updateCreatorProfile(profile),
  getReport: (input = {}) => api.getCreatorProfileReports(input),
};

const demoCreatorProfileRepository: CreatorProfileRepository = {
  async get() {
    const state = await demoSessionRepository.getState();
    return state.creatorProfile;
  },
  async update(profile) {
    let result: CreatorProfileData | null = null;
    await updateDemoState((state) => {
      result = {
        ...state.creatorProfile,
        profile: {
          ...state.creatorProfile.profile,
          ...profile,
        },
      };
      return {
        ...state,
        updatedAt: new Date(Date.parse(state.updatedAt) + 1_000).toISOString(),
        creatorProfile: result,
      };
    });
    return result!;
  },
  async getReport(input = {}) {
    const state = await demoSessionRepository.getState();
    const start = input.start ?? state.creatorProfileReport.range.start;
    const end = input.end ?? state.creatorProfileReport.range.end;
    const startTime = Date.parse(start);
    const endTime = Date.parse(end);
    const days =
      Number.isFinite(startTime) && Number.isFinite(endTime)
        ? Math.max(1, Math.round((endTime - startTime) / 86_400_000) + 1)
        : state.creatorProfileReport.range.days;
    return {
      ...state.creatorProfileReport,
      range: { start, end, days },
    };
  },
};

const apiRecommendationRepository: RecommendationRepository = {
  getStats: (input = {}) => api.getRecommendationStats(input),
  async list(input = {}) {
    return (await api.getRecommendations(input)).data;
  },
  create: (input) => api.createRecommendation(input),
  delete: (id) => api.deleteRecommendation(id),
};

const demoRecommendationRepository: RecommendationRepository = {
  async getStats(input = {}) {
    const summary = (await demoSessionRepository.getState())
      .recommendationStats;
    return {
      ...summary,
      range: {
        start: input.start ?? summary.range.start,
        end: input.end ?? summary.range.end,
        days: summary.range.days,
      },
    };
  },
  async list(input = {}) {
    const recommendations = (await demoSessionRepository.getState())
      .recommendations;
    return input.status
      ? recommendations.filter((item) => item.status === input.status)
      : recommendations;
  },
  async create(input) {
    let created = null;
    await updateDemoState((state) => {
      const timestamp = nextDemoTimestamp(state);
      created = {
        id: `demo-recommendation-local-${state.recommendations.length + 1}`,
        workspace_id: state.dashboard.workspace.id,
        name: input.name,
        url: input.url ?? null,
        status: input.status ?? "active",
        created_at: timestamp,
        metrics: { views: 0, subscribers: 0, conversion_rate: 0 },
      };
      return {
        ...state,
        updatedAt: timestamp,
        recommendations: [...state.recommendations, created!],
      };
    });
    return created!;
  },
  async delete(id) {
    await updateDemoState((state) => ({
      ...state,
      updatedAt: nextDemoTimestamp(state),
      recommendations: state.recommendations.filter((item) => item.id !== id),
    }));
  },
};

const filterDemoSubscribers = (
  state: DemoState,
  input: Parameters<SubscriberRepository["list"]>[0] = {},
) => {
  const query = input?.query?.trim().toLowerCase();
  const createdFrom = input?.createdFrom ? Date.parse(input.createdFrom) : null;
  const createdTo = input?.createdTo
    ? Date.parse(input.createdTo) + 86_399_999
    : null;

  return state.subscribers.filter((subscriber) => {
    if (input?.status && subscriber.status !== input.status) return false;
    if (input?.neverEngaged && (subscriber.last_opened_at || subscriber.last_clicked_at)) return false;
    if (
      query &&
      ![subscriber.email, subscriber.name, subscriber.signup_source]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(query))
    ) {
      return false;
    }
    const createdAt = Date.parse(subscriber.created_at);
    if (createdFrom !== null && createdAt < createdFrom) return false;
    if (createdTo !== null && createdAt > createdTo) return false;
    return true;
  });
};

const addDemoSubscriber = (
  state: DemoState,
  subscriber: Subscriber,
): DemoState => ({
  ...state,
  updatedAt: subscriber.updated_at,
  subscribers: [subscriber, ...state.subscribers],
  subscriberAnalytics: {
    ...state.subscriberAnalytics,
    totals: {
      ...state.subscriberAnalytics.totals,
      total_subscribers: state.subscriberAnalytics.totals.total_subscribers + 1,
      active_subscribers:
        state.subscriberAnalytics.totals.active_subscribers + 1,
      new_subscribers: state.subscriberAnalytics.totals.new_subscribers + 1,
      today: {
        ...state.subscriberAnalytics.totals.today,
        new_subscribers:
          state.subscriberAnalytics.totals.today.new_subscribers + 1,
      },
    },
  },
  dashboard: {
    ...state.dashboard,
    subscribers: {
      ...state.dashboard.subscribers,
      today: state.dashboard.subscribers.today + 1,
      last_7_days: state.dashboard.subscribers.last_7_days + 1,
      last_30_days: state.dashboard.subscribers.last_30_days + 1,
      total: state.dashboard.subscribers.total + 1,
    },
    recent_subscribers: [
      subscriber,
      ...state.dashboard.recent_subscribers,
    ].slice(0, 4),
  },
});

const createDemoSubscriber = (
  state: DemoState,
  input: { email: string; name?: string },
  sequence = 1,
): Subscriber => {
  const now = new Date(
    Date.parse(state.updatedAt) + state.subscribers.length * 1_000 + sequence,
  ).toISOString();
  const name = input.name?.trim() || null;
  const [firstName, ...lastNameParts] = name?.split(/\s+/) ?? [];
  return {
    id: `demo-subscriber-local-${state.subscribers.length + sequence}`,
    workspace_id: state.dashboard.workspace.id,
    email: input.email.trim().toLowerCase(),
    name,
    first_name: firstName || null,
    last_name: lastNameParts.join(" ") || null,
    status: "active",
    signup_source: "Manual demo entry",
    sent_count: 0,
    open_count: 0,
    click_count: 0,
    open_rate: 0,
    click_rate: 0,
    created_at: now,
    updated_at: now,
  };
};

const recordDemoCaptureSignup = async (
  kind: "form" | "landing_page",
  id: string,
  input: { email: string; first_name?: string; last_name?: string },
) => {
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes("@")) throw new Error("A valid email is required.");
  const state = await updateDemoState((current) => {
    const records = kind === "form" ? current.forms : current.landingPages;
    const capture = records.find((record) => record.id === id && record.status === "published");
    if (!capture) throw new Error("Publish this capture before submitting a test signup.");
    if (current.subscribers.some((subscriber) => subscriber.email === email)) return current;

    const name = [input.first_name, input.last_name].filter(Boolean).join(" ");
    const subscriber = { ...createDemoSubscriber(current, { email, name }), signup_source: capture.name };
    return addDemoSubscriber(current, subscriber);
  });
  return state.subscribers.find((subscriber) => subscriber.email === email)!;
};

const demoSubscriberRepository: SubscriberRepository = {
  async get(id) {
    const subscriber = (
      await demoSessionRepository.getState()
    ).subscribers.find((item) => item.id === id);
    if (!subscriber) throw new Error("Subscriber not found");
    return subscriber;
  },
  async list(input = {}) {
    const state = await demoSessionRepository.getState();
    const filtered = filterDemoSubscribers(state, input);
    const page = Math.max(1, input.page || 1);
    const perPage = Math.max(1, input.perPage || 10);
    const start = (page - 1) * perPage;
    return {
      data: filtered.slice(start, start + perPage),
      meta: { total: filtered.length, page, per_page: perPage },
    };
  },
  async getAnalytics(input = {}) {
    const state = await demoSessionRepository.getState();
    const start = input.start
      ? Date.parse(input.start)
      : Number.NEGATIVE_INFINITY;
    const end = input.end
      ? Date.parse(input.end) + 86_399_999
      : Number.POSITIVE_INFINITY;
    const series = state.subscriberAnalytics.series.filter((point) => {
      const day = Date.parse(point.day);
      return day >= start && day <= end;
    });
    return {
      ...state.subscriberAnalytics,
      range: {
        start:
          series[0]?.day ||
          input.start ||
          state.subscriberAnalytics.range.start,
        end:
          series[series.length - 1]?.day ||
          input.end ||
          state.subscriberAnalytics.range.end,
        days: series.length,
      },
      series,
    };
  },
  async getTags(id) {
    const state = await demoSessionRepository.getState();
    const subscriber = state.subscribers.find((item) => item.id === id);
    if (!subscriber) throw new Error("Subscriber not found");
    return demoSubscriberTags(state, subscriber)
      .map(({ id: tagId, name, color }) => ({ id: tagId, name, color }));
  },
  async getSegments(id) {
    const state = await demoSessionRepository.getState();
    if (!state.subscribers.some((subscriber) => subscriber.id === id)) {
      throw new Error("Subscriber not found");
    }
    return state.segments.map(({ id: segmentId, name, estimated_count }) => ({
      id: segmentId,
      name,
      estimated_count,
      member: true,
    }));
  },
  async getEmailHistory(id) {
    const state = await demoSessionRepository.getState();
    if (!state.subscribers.some((subscriber) => subscriber.id === id)) {
      throw new Error("Subscriber not found");
    }
    return state.broadcasts.slice(0, 5).map((broadcast) => ({
      id: `demo-email-${id}-${broadcast.id}`,
      broadcast_id: broadcast.id,
      subject: broadcast.subject,
      status: broadcast.status === "sent" ? "delivered" : broadcast.status,
      sent_at: broadcast.sent_at,
    }));
  },
  async getPurchases(id) {
    const state = await demoSessionRepository.getState();
    const subscriber = state.subscribers.find((item) => item.id === id);
    if (!subscriber) throw new Error("Subscriber not found");
    const numericId = Number.parseInt(id.split("-").at(-1) ?? "1", 10) || 1;
    if (numericId % 4 !== 0) return [];
    return [
      {
        id: `demo-purchase-${id}`,
        product_id: "creator-systems-workbook",
        product_name: "Creator Systems Workbook",
        amount_cents: 4_900,
        currency: "USD",
        occurred_at: subscriber.created_at,
      },
    ];
  },
  async create(input) {
    const email = input.email.trim().toLowerCase();
    if (!email || !email.includes("@"))
      throw new Error("A valid email is required");
    const state = await demoSessionRepository.getState();
    if (state.subscribers.some((subscriber) => subscriber.email === email)) {
      throw new Error("Subscriber already exists");
    }
    const subscriber = createDemoSubscriber(state, { ...input, email });
    await updateDemoState((current) => addDemoSubscriber(current, subscriber));
    return subscriber;
  },
  async importCsv(file) {
    const state = await demoSessionRepository.getState();
    const rows = (await file.text())
      .split(/\r?\n/)
      .map((row) => row.trim())
      .filter(Boolean);
    const existing = new Set(
      state.subscribers.map((subscriber) => subscriber.email.toLowerCase()),
    );
    const created: Subscriber[] = [];
    let updated = 0;
    let invalid = 0;

    rows.forEach((row, index) => {
      const [rawEmail, rawName] = row.split(",").map((value) => value.trim());
      const email = rawEmail?.toLowerCase();
      if (index === 0 && email === "email") return;
      if (!email || !email.includes("@")) {
        invalid += 1;
        return;
      }
      if (existing.has(email)) {
        updated += 1;
        return;
      }
      existing.add(email);
      created.push(
        createDemoSubscriber(
          { ...state, subscribers: [...created, ...state.subscribers] },
          { email, name: rawName },
          index + 1,
        ),
      );
    });

    if (created.length > 0) {
      await updateDemoState((current) =>
        created.reduce(
          (next, subscriber) => addDemoSubscriber(next, subscriber),
          current,
        ),
      );
    }
    return { created: created.length, updated, invalid };
  },
  async bulk(input) {
    const ids = new Set(input.subscriberIds);
    let affected = 0;
    await updateDemoState((state) => {
      let totalDelta = 0;
      let activeDelta = 0;
      let unsubscribedDelta = 0;
      let bouncedDelta = 0;

      const adjustStatus = (
        status: string | null | undefined,
        delta: number,
      ) => {
        if (status === "active") activeDelta += delta;
        if (status === "unsubscribed") unsubscribedDelta += delta;
        if (status === "bounced") bouncedDelta += delta;
      };

      const subscribers =
        input.action === "delete"
          ? state.subscribers.filter((subscriber) => {
              if (!ids.has(subscriber.id)) return true;
              affected += 1;
              totalDelta -= 1;
              adjustStatus(subscriber.status, -1);
              return false;
            })
          : state.subscribers.map((subscriber) => {
              if (!ids.has(subscriber.id)) return subscriber;
              const nextStatus =
                input.action === "unsubscribe" ? "unsubscribed" : "active";
              if (subscriber.status === nextStatus) return subscriber;
              affected += 1;
              adjustStatus(subscriber.status, -1);
              adjustStatus(nextStatus, 1);
              return {
                ...subscriber,
                status: nextStatus,
              };
            });
      const updatedById = new Map(
        subscribers.map((subscriber) => [subscriber.id, subscriber]),
      );
      return {
        ...state,
        subscribers,
        subscriberAnalytics: {
          ...state.subscriberAnalytics,
          totals: {
            ...state.subscriberAnalytics.totals,
            total_subscribers: Math.max(
              0,
              state.subscriberAnalytics.totals.total_subscribers + totalDelta,
            ),
            active_subscribers: Math.max(
              0,
              state.subscriberAnalytics.totals.active_subscribers + activeDelta,
            ),
            unsubscribed_subscribers: Math.max(
              0,
              state.subscriberAnalytics.totals.unsubscribed_subscribers +
                unsubscribedDelta,
            ),
            bounced_subscribers: Math.max(
              0,
              state.subscriberAnalytics.totals.bounced_subscribers +
                bouncedDelta,
            ),
          },
        },
        dashboard: {
          ...state.dashboard,
          subscribers: {
            ...state.dashboard.subscribers,
            total: Math.max(0, state.dashboard.subscribers.total + totalDelta),
          },
          recent_subscribers: state.dashboard.recent_subscribers
            .map((subscriber) => updatedById.get(subscriber.id))
            .filter((subscriber): subscriber is Subscriber =>
              Boolean(subscriber),
            ),
        },
      };
    });
    return input.action === "delete"
      ? { action: input.action, deleted: affected }
      : { action: input.action, updated: affected };
  },
  async exportCsv(input = {}) {
    const state = await demoSessionRepository.getState();
    const subscribers = filterDemoSubscribers(state, {
      status: input.status,
      query: input.query,
      createdFrom: input.createdFrom,
      createdTo: input.createdTo,
    });
    const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const rows = [
      "email,name,status,signup_source,created_at",
      ...subscribers.map((subscriber) =>
        [
          subscriber.email,
          subscriber.name || "",
          subscriber.status || "",
          subscriber.signup_source || "",
          subscriber.created_at,
        ]
          .map(escape)
          .join(","),
      ),
    ];
    return new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
  },
};

const apiPortfolioRepository: PortfolioSimulationRepository = {
  simulateRetention: () => api.simulateRetention(),
  simulateBilling: (operation, planKey, idempotencyKey) =>
    api.simulateBilling(operation, planKey, idempotencyKey),
};

const demoPortfolioRepository: PortfolioSimulationRepository = {
  async simulateRetention() {
    return {
      status: "completed",
      simulated: true,
      external_requests: false,
      event_names: [
        "creator_became_at_risk",
        "experiment_assigned",
        "experiment_exposed",
        "creator_reactivated",
      ],
      readout_status: "insufficient_evidence",
      attribution_window_hours: 336,
    };
  },
  async simulateBilling(operation) {
    return {
      status: operation === "upgrade" ? "completed" : "previewed",
      simulated: true,
      external_requests: false,
      event_names:
        operation === "preview"
          ? ["billing_plan_viewed"]
          : ["billing_upgrade_started", "billing_upgrade_completed"],
    };
  },
};

const fakeExternalServices = createFakeExternalServices();

export const createBrowserAppServices = (): AppServices => {
  const runtime = getAppRuntime();

  if (runtime === "demo") {
    return {
      runtime,
      dashboard: demoDashboardRepository,
      activationExperiment: demoActivationExperimentRepository,
      growth: demoGrowthRepository,
      growthContent: demoGrowthContentRepository,
      templates: demoTemplateRepository,
      broadcasts: demoBroadcastRepository,
      sequences: demoSequenceRepository,
      integrations: demoIntegrationRepository,
      webhookEndpoints: demoWebhookEndpointRepository,
      audienceOrganization: demoAudienceOrganizationRepository,
      notifications: demoNotificationRepository,
      workspaceSettings: demoWorkspaceSettingsRepository,
      media: demoMediaRepository,
      subscribers: demoSubscriberRepository,
      creatorProfile: demoCreatorProfileRepository,
      recommendations: demoRecommendationRepository,
      portfolio: demoPortfolioRepository,
      demoSession: demoSessionRepository,
      ...fakeExternalServices,
    };
  }

  return {
    runtime,
    dashboard: apiDashboardRepository,
    activationExperiment: apiActivationExperimentRepository,
    growth: apiGrowthRepository,
    growthContent: apiGrowthContentRepository,
    templates: apiTemplateRepository,
    broadcasts: apiBroadcastRepository,
    sequences: apiSequenceRepository,
    integrations: apiIntegrationRepository,
    webhookEndpoints: apiWebhookEndpointRepository,
    audienceOrganization: apiAudienceOrganizationRepository,
    notifications: apiNotificationRepository,
    workspaceSettings: apiWorkspaceSettingsRepository,
    media: apiMediaRepository,
    subscribers: apiSubscriberRepository,
    creatorProfile: apiCreatorProfileRepository,
    recommendations: apiRecommendationRepository,
    portfolio: apiPortfolioRepository,
    kit: apiKitProvider,
  };
};
