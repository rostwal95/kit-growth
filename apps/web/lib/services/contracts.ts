import type {
  ActivationExperience,
  Broadcast,
  BroadcastAnalyticsSummary,
  BroadcastAudience,
  BroadcastPerformance,
  BroadcastReview,
  BroadcastSendInput,
  BroadcastSendResult,
  CreateBroadcastParams,
  CreateTemplateParams,
  CreatorProfileData,
  CreatorProfileReport,
  DashboardData,
  CreateFormParams,
  CreateLandingPageParams,
  ContentReport,
  ExperimentExposure,
  Form,
  GrowContentReport,
  GrowthReadout,
  GrowthCommandCenterData,
  GrowthRange,
  GrowthScenarioKey,
  Integration,
  KitAccount,
  KitBroadcastRecord,
  KitFormRecord,
  KitPage,
  KitSubscriberRecord,
  LandingPage,
  MediaAsset,
  Notification,
  PortfolioSimulationResult,
  Recommendation,
  RecommendationAnalyticsSummary,
  Segment,
  SegmentRules,
  Sequence,
  SequenceStep,
  Subscriber,
  SubscriberAnalytics,
  SubscriberEmailHistoryItem,
  SubscriberPurchase,
  SubscriberSegment,
  SubscriberTag,
  SubscribersResponse,
  Tag,
  Template,
  UpdateBroadcastParams,
  UpdateFormParams,
  UpdateLandingPageParams,
  WebhookEndpoint,
  WorkspaceSettings,
} from "@/lib/api";
import type { DemoState } from "@/lib/demo/seed";

export type ServiceRuntime = "api" | "demo";

export interface DashboardRepository {
  getDashboard(): Promise<DashboardData>;
}

export interface DemoSessionRepository {
  getState(): Promise<DemoState>;
  reset(): Promise<DemoState>;
}

export interface ActivationExperimentRepository {
  assign(): Promise<ActivationExperience>;
  recordExposure(assignmentId: string): Promise<ExperimentExposure>;
  getReadout(): Promise<GrowthReadout>;
}

export interface GrowthRepository {
  getCommandCenter(input: {
    scenario?: GrowthScenarioKey;
    range: GrowthRange;
  }): Promise<GrowthCommandCenterData>;
}

export interface WorkspaceSettingsRepository {
  get(): Promise<WorkspaceSettings>;
  update(settings: WorkspaceSettings): Promise<WorkspaceSettings>;
}

export interface TemplateRepository {
  list(input?: { type?: string; query?: string }): Promise<Template[]>;
  get(id: string): Promise<Template>;
  create(input: CreateTemplateParams): Promise<Template>;
}

export interface BroadcastRepository {
  list(): Promise<Broadcast[]>;
  getSummary(): Promise<BroadcastAnalyticsSummary>;
  getLatestPerformance(): Promise<BroadcastPerformance | null>;
  get(id: string): Promise<Broadcast>;
  create(input: CreateBroadcastParams): Promise<Broadcast>;
  update(id: string, input: UpdateBroadcastParams): Promise<Broadcast>;
  delete(id: string): Promise<void>;
  review(id: string, audience: BroadcastAudience): Promise<BroadcastReview>;
  send(id: string, input: BroadcastSendInput): Promise<BroadcastSendResult>;
}

export interface SequenceRepository {
  list(): Promise<Sequence[]>;
  get(id: string): Promise<Sequence>;
  create(input: {
    name: string;
    status?: string;
    steps?: SequenceStep[];
  }): Promise<Sequence>;
  update(
    id: string,
    input: { name?: string; status?: string; steps?: SequenceStep[] },
  ): Promise<Sequence>;
  delete(id: string): Promise<void>;
}

export interface IntegrationRepository {
  list(): Promise<Integration[]>;
  connect(provider: string): Promise<Integration>;
  delete(id: string): Promise<void>;
}

export interface WebhookEndpointRepository {
  list(): Promise<WebhookEndpoint[]>;
  create(input: {
    url: string;
    events: string[];
    status?: string;
  }): Promise<WebhookEndpoint>;
  delete(id: string): Promise<void>;
}

export interface AudienceOrganizationRepository {
  listTags(): Promise<Tag[]>;
  createTag(input: { name: string; color?: string }): Promise<Tag>;
  listSegments(): Promise<Segment[]>;
  createSegment(input: { name: string; rules: SegmentRules }): Promise<Segment>;
  previewSegmentRules(
    rules: SegmentRules,
  ): Promise<{ estimated_count: number }>;
}

export interface NotificationRepository {
  list(): Promise<Notification[]>;
  markRead(id: string, read?: boolean): Promise<Notification>;
  clear(): Promise<void>;
}

export interface GrowthContentRepository {
  getReport(input?: {
    start?: string;
    end?: string;
    range?: number;
    type?: "form" | "landing_page";
  }): Promise<GrowContentReport>;
  getContentReport(
    type: "form" | "landing_page",
    id: string,
    input?: { start?: string; end?: string },
  ): Promise<ContentReport>;
  createForm(input: CreateFormParams): Promise<Form>;
  getForm(id: string): Promise<Form>;
  updateForm(id: string, input: UpdateFormParams): Promise<Form>;
  publishForm(id: string): Promise<Form>;
  unpublishForm(id: string): Promise<Form>;
  deleteForm(id: string): Promise<void>;
  submitForm(
    id: string,
    input: {
      email: string;
      first_name?: string;
      last_name?: string;
      custom_fields?: Record<string, string>;
      tag_ids?: string[];
      referrer?: string;
      utm?: Record<string, string>;
      website?: string;
    },
  ): Promise<{
    id: string;
    form_id: string;
    subscriber_id?: string | null;
  }>;
  createLandingPage(input: CreateLandingPageParams): Promise<LandingPage>;
  getLandingPage(id: string): Promise<LandingPage>;
  updateLandingPage(
    id: string,
    input: UpdateLandingPageParams,
  ): Promise<LandingPage>;
  publishLandingPage(id: string): Promise<LandingPage>;
  unpublishLandingPage(id: string): Promise<LandingPage>;
  deleteLandingPage(id: string): Promise<void>;
  submitLandingPage(
    id: string,
    input: {
      email: string;
      first_name?: string;
      last_name?: string;
      custom_fields?: Record<string, string>;
      tag_ids?: string[];
      referrer?: string;
      utm?: Record<string, string>;
      website?: string;
    },
  ): Promise<{
    id: string;
    landing_page_id: string;
    subscriber_id?: string | null;
  }>;
}

export interface MediaRepository {
  uploadImage(file: File): Promise<MediaAsset>;
}

export interface SubscriberRepository {
  get(id: string): Promise<Subscriber>;
  list(input?: {
    status?: string;
    query?: string;
    page?: number;
    perPage?: number;
    createdFrom?: string;
    createdTo?: string;
    neverEngaged?: boolean;
  }): Promise<SubscribersResponse>;
  getAnalytics(input?: {
    start?: string;
    end?: string;
  }): Promise<SubscriberAnalytics>;
  getTags(id: string): Promise<SubscriberTag[]>;
  getSegments(id: string): Promise<SubscriberSegment[]>;
  getEmailHistory(id: string): Promise<SubscriberEmailHistoryItem[]>;
  getPurchases(id: string): Promise<SubscriberPurchase[]>;
  create(input: { email: string; name?: string }): Promise<Subscriber>;
  importCsv(file: File): Promise<{
    created: number;
    updated: number;
    invalid: number;
  }>;
  bulk(input: {
    action: "unsubscribe" | "resubscribe" | "delete";
    subscriberIds: string[];
  }): Promise<{ updated?: number; deleted?: number; action: string }>;
  exportCsv(input?: {
    status?: string;
    query?: string;
    createdFrom?: string;
    createdTo?: string;
    sourceType?: "form" | "landing_page";
    sourceId?: string;
  }): Promise<Blob>;
}

export interface CreatorProfileRepository {
  get(): Promise<CreatorProfileData>;
  update(profile: Record<string, unknown>): Promise<CreatorProfileData>;
  getReport(input?: {
    start?: string;
    end?: string;
  }): Promise<CreatorProfileReport>;
}

export interface RecommendationRepository {
  getStats(input?: {
    start?: string;
    end?: string;
  }): Promise<RecommendationAnalyticsSummary>;
  list(input?: { status?: string }): Promise<Recommendation[]>;
  create(input: {
    name: string;
    url?: string;
    status?: string;
  }): Promise<Recommendation>;
  delete(id: string): Promise<void>;
}

export interface PortfolioSimulationRepository {
  simulateRetention(): Promise<PortfolioSimulationResult>;
  simulateBilling(
    operation: "preview" | "upgrade",
    planKey: string,
    idempotencyKey: string,
  ): Promise<PortfolioSimulationResult>;
}

export type SimulatedDeliveryStatus =
  "queued" | "processing" | "delivered" | "opened" | "clicked" | "failed";

export interface Mailer {
  sendBroadcast(input: {
    broadcastId: string;
  }): Promise<{ deliveryId: string }>;
  advanceDelivery(deliveryId: string): Promise<SimulatedDeliveryStatus>;
}

export interface WebhookDispatcher {
  dispatch(input: {
    endpointId: string;
    eventName: string;
    payload: Record<string, unknown>;
  }): Promise<{ deliveryId: string; simulated: boolean }>;
}

export interface BillingProvider {
  getPlan(): Promise<{ key: string; status: string }>;
  startUpgrade(planKey: string): Promise<{ status: "started" | "completed" }>;
}

export interface KitProvider {
  mode: "fixture" | "live";
  getAccount(): Promise<KitAccount>;
  listForms(input?: {
    after?: string;
    before?: string;
    perPage?: number;
  }): Promise<KitPage<KitFormRecord>>;
  listSubscribers(input?: {
    after?: string;
    before?: string;
    perPage?: number;
  }): Promise<KitPage<KitSubscriberRecord>>;
  listBroadcasts(input?: {
    after?: string;
    before?: string;
    perPage?: number;
  }): Promise<KitPage<KitBroadcastRecord>>;
}

export interface AppServices {
  runtime: ServiceRuntime;
  dashboard: DashboardRepository;
  activationExperiment: ActivationExperimentRepository;
  growth: GrowthRepository;
  growthContent: GrowthContentRepository;
  templates: TemplateRepository;
  broadcasts: BroadcastRepository;
  sequences: SequenceRepository;
  integrations: IntegrationRepository;
  webhookEndpoints: WebhookEndpointRepository;
  audienceOrganization: AudienceOrganizationRepository;
  notifications: NotificationRepository;
  workspaceSettings: WorkspaceSettingsRepository;
  media: MediaRepository;
  subscribers: SubscriberRepository;
  creatorProfile: CreatorProfileRepository;
  recommendations: RecommendationRepository;
  portfolio: PortfolioSimulationRepository;
  demoSession?: DemoSessionRepository;
  mailer?: Mailer;
  webhooks?: WebhookDispatcher;
  billing?: BillingProvider;
  kit: KitProvider;
}
