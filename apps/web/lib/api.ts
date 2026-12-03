import {
  welcomeSequenceHealthSchema,
  type IntegrationHealthWorkflow,
  type WelcomeSequenceCommand,
} from "@/lib/welcomeSequenceHealth";

const normalizeApiBase = (value: string) => value.replace(/\/+$/, "");
const ensureApiVersion = (value: string) => {
  const trimmed = normalizeApiBase(value);
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
};

const PUBLIC_API_BASE_URL = ensureApiVersion(
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001",
);
const INTERNAL_API_BASE_URL = ensureApiVersion(
  process.env.API_URL || PUBLIC_API_BASE_URL,
);
const API_BASE_URL =
  typeof window === "undefined" ? INTERNAL_API_BASE_URL : PUBLIC_API_BASE_URL;

export const resolveApiUrl = (path: string) => {
  try {
    return new URL(path, API_BASE_URL).toString();
  } catch {
    return path;
  }
};

export const resolvePublicApiUrl = (path: string) =>
  new URL(path, PUBLIC_API_BASE_URL).toString();

export const FALLBACK_WORKSPACE_ID = "00000000-0000-0000-0000-000000000000";

const USER_ID_STORAGE_KEY = "kit.userId";
const USER_NAME_STORAGE_KEY = "kit.userName";
const USER_EMAIL_STORAGE_KEY = "kit.userEmail";
const WORKSPACE_ID_STORAGE_KEY = "kit.workspaceId";
const ACCESS_TOKEN_STORAGE_KEY = "kit.accessToken";
const USER_ID_COOKIE_KEY = "kit.userId";
const WORKSPACE_ID_COOKIE_KEY = "kit.workspaceId";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const isBrowser = typeof window !== "undefined";

const readStorage = (key: string): string | null => {
  if (!isBrowser) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const readCookie = (key: string): string | null => {
  if (!isBrowser) return null;
  const cookie = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${key}=`));
  if (!cookie) {
    return null;
  }
  const value = cookie.split("=").slice(1).join("=");
  return value ? decodeURIComponent(value) : null;
};

const writeStorage = (key: string, value: string | null) => {
  if (!isBrowser) return;
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors (private mode or storage disabled)
  }
};

const writeCookie = (
  key: string,
  value: string | null,
  maxAgeSeconds = COOKIE_MAX_AGE_SECONDS,
) => {
  if (!isBrowser) return;
  const encodedValue = value ? encodeURIComponent(value) : "";
  const maxAge = value ? maxAgeSeconds : 0;
  document.cookie = `${key}=${encodedValue}; Max-Age=${maxAge}; Path=/; SameSite=Lax`;
};

const clearSessionStorage = () => {
  writeStorage(USER_ID_STORAGE_KEY, null);
  writeStorage(USER_NAME_STORAGE_KEY, null);
  writeStorage(USER_EMAIL_STORAGE_KEY, null);
  writeStorage(WORKSPACE_ID_STORAGE_KEY, null);
  writeStorage(ACCESS_TOKEN_STORAGE_KEY, null);
  writeCookie(USER_ID_COOKIE_KEY, null);
  writeCookie(WORKSPACE_ID_COOKIE_KEY, null);
};

export const getStoredUserName = (): string | null => {
  const name = readStorage(USER_NAME_STORAGE_KEY);
  if (name && name.trim()) {
    return name;
  }
  const email = readStorage(USER_EMAIL_STORAGE_KEY);
  return email && email.trim() ? email : null;
};

export const getStoredUserId = (): string | null => {
  const userId =
    readStorage(USER_ID_STORAGE_KEY) ?? readCookie(USER_ID_COOKIE_KEY);
  return userId && userId.trim() ? userId : null;
};

export const getStoredUserEmail = (): string | null => {
  const email = readStorage(USER_EMAIL_STORAGE_KEY);
  return email && email.trim() ? email : null;
};

export const getStoredAccessToken = (): string | null => {
  const token = readStorage(ACCESS_TOKEN_STORAGE_KEY);
  return token && token.trim() ? token : null;
};

export const getStoredWorkspaceId = (): string | null => {
  const workspaceId =
    readStorage(WORKSPACE_ID_STORAGE_KEY) ??
    readCookie(WORKSPACE_ID_COOKIE_KEY);
  return workspaceId && workspaceId.trim() ? workspaceId : null;
};

export type BroadcastStatus =
  "draft" | "scheduled" | "sending" | "sent" | "failed";
export type BroadcastAudience =
  | { type: "all_active" }
  | { type: "segment" | "tag"; id: string };

export type BroadcastSendInput = {
  audience: BroadcastAudience;
  reviewRevision: string;
  scheduledFor?: string;
  idempotencyKey?: string;
};

export type BroadcastReview = {
  revision: string;
  html: string;
  subject: string;
  preview_text?: string | null;
  from_name?: string | null;
  from_email: string;
  recipient_count: number;
  audience_label: string;
};

export type BroadcastSendResult = {
  data: {
    broadcast_id: string;
    send_batch_id: string;
    total_recipients: number;
    scheduled_for?: string | null;
  };
};

export const broadcastSendKey = (
  id: string,
  audience: BroadcastAudience,
  reviewRevision: string,
  scheduledFor?: string,
) => {
  const parts = ["broadcast-send", id, audience.type, "id" in audience ? audience.id : "", reviewRevision];
  if (scheduledFor) parts.push(scheduledFor);
  return parts.join(":");
};

export type FormStatus = "draft" | "published" | "archived";
export type LandingPageStatus = "draft" | "published" | "archived";

export interface Broadcast {
  id: string;
  workspace_id: string;
  name: string;
  subject: string;
  preview_text?: string | null;
  from_name?: string | null;
  from_email?: string | null;
  status: BroadcastStatus;
  document: Record<string, unknown>; // Tiptap JSON
  rendered_html?: string | null;
  can_send?: boolean;
  scheduled_for?: string | null;
  sent_at?: string | null;
  created_at: string;
  updated_at: string;
  metrics?: {
    sent_count?: number | null;
    open_rate?: number | null;
    click_rate?: number | null;
  };
  audience?: {
    type?: string | null;
    id?: string | null;
    label?: string | null;
  };
}

export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
}

export interface WorkspaceSummary {
  id: string;
  name?: string | null;
  handle?: string | null;
  role?: string | null;
}

export interface AuthSession {
  user: AuthUser;
  workspaces: WorkspaceSummary[];
  access_token?: string;
  access_token_expires_at?: string;
}

export interface UserRecord {
  id: string;
  email: string;
  name?: string | null;
  created_at?: string | null;
}

export interface Subscriber {
  id: string;
  workspace_id: string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  name?: string | null;
  status?: string | null;
  signup_source?: string | null;
  utm?: Record<string, unknown> | null;
  custom_fields?: Record<string, unknown> | null;
  last_opened_at?: string | null;
  last_clicked_at?: string | null;
  sent_count?: number | null;
  open_count?: number | null;
  click_count?: number | null;
  open_rate?: number | null;
  click_rate?: number | null;
  created_at: string;
  updated_at: string;
}

export interface SubscriberTag {
  id: string;
  name: string;
  color?: string | null;
}

export interface SubscriberSegment {
  id: string;
  name: string;
  estimated_count?: number | null;
  member?: boolean;
}

export interface SubscriberEmailHistoryItem {
  id: string;
  broadcast_id?: string | null;
  subject?: string | null;
  status?: string | null;
  sent_at?: string | null;
}

export interface SubscriberPurchase {
  id: string;
  product_id?: string | null;
  product_name?: string | null;
  amount_cents: number;
  currency: string;
  occurred_at?: string | null;
}

export interface Form {
  id: string;
  workspace_id: string;
  name: string;
  status: FormStatus;
  display_mode: string;
  settings: Record<string, unknown>;
  public_url?: string | null;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
  document?: Record<string, unknown>;
}

export interface CreateFormParams {
  name: string;
  display_mode: string;
  document: Record<string, unknown>;
  settings?: Record<string, unknown>;
  status?: FormStatus;
  published_at?: string;
}

export type UpdateFormParams = Partial<CreateFormParams>;

export interface LandingPage {
  id: string;
  workspace_id: string;
  name: string;
  status: LandingPageStatus;
  slug?: string | null;
  settings: Record<string, unknown>;
  public_url?: string | null;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
  document?: Record<string, unknown>;
  thank_you_document?: Record<string, unknown>;
}

export interface CreateLandingPageParams {
  name: string;
  document: Record<string, unknown>;
  thank_you_document?: Record<string, unknown>;
  settings?: Record<string, unknown>;
  status?: LandingPageStatus;
  slug?: string;
  published_at?: string;
}

export type UpdateLandingPageParams = Partial<CreateLandingPageParams>;

export interface CreateBroadcastParams {
  name: string;
  subject: string;
  preview_text?: string;
  from_name?: string;
  from_email?: string;
  status?: BroadcastStatus;
  document?: Record<string, unknown>;
  scheduled_for?: string;
  sent_at?: string;
}

export interface UpdateBroadcastParams extends Omit<
  Partial<CreateBroadcastParams>,
  "scheduled_for"
> {
  scheduled_for?: string | null;
}

export interface Template {
  id: string;
  workspace_id?: string | null;
  type: string;
  category?: string | null;
  name: string;
  thumbnail_url?: string | null;
  document?: Record<string, unknown>;
  created_at: string;
}

export interface CreateTemplateParams {
  type: string;
  category?: string;
  name: string;
  thumbnail_url?: string;
  document: Record<string, unknown>;
}

export interface MediaAsset {
  id: string;
  workspace_id: string;
  kind: string;
  storage_key?: string | null;
  url: string;
  thumbnail_url?: string | null;
  meta?: Record<string, unknown>;
  created_at?: string | null;
}

export interface UnsplashPhoto {
  id: string;
  url: string;
  thumb_url: string;
  alt?: string | null;
  width?: number | null;
  height?: number | null;
  author?: string | null;
}

export interface UnsplashSearchResponse {
  query: string;
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
  results: UnsplashPhoto[];
}

export interface Tag {
  id: string;
  workspace_id: string;
  name: string;
  color?: string | null;
  subscriber_count?: number;
  created_at?: string | null;
}

export type SegmentRule = {
  field: string;
  op: string;
  value: string | string[] | number | null;
};

export type SegmentRules = {
  op: "and" | "or";
  children: SegmentRule[];
};

export interface Segment {
  id: string;
  workspace_id: string;
  name: string;
  estimated_count?: number | null;
  rules?: SegmentRules;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface Integration {
  id: string;
  workspace_id: string;
  provider: string;
  status: string;
  meta?: Record<string, unknown> | null;
  connected_at?: string | null;
}

export interface WebhookEndpoint {
  id: string;
  workspace_id: string;
  url: string;
  events: string[];
  status: string;
  secret_preview?: string | null;
  created_at?: string | null;
}

export interface Notification {
  id: string;
  workspace_id: string;
  user_id: string;
  kind: string;
  title: string;
  body?: string | null;
  data?: Record<string, unknown> | null;
  read_at?: string | null;
  created_at?: string | null;
}

export interface WorkspaceSettings {
  domain: {
    customDomain: string;
    verified: boolean;
  };
  seo: {
    title: string;
    description: string;
  };
  analytics: {
    googleAnalyticsId: string;
    facebookPixelId: string;
  };
}

export interface SequenceStep {
  id?: string;
  position: number;
  delay_days: number;
  subject?: string | null;
  document?: Record<string, unknown>;
  created_at?: string | null;
}

export interface Sequence {
  id: string;
  workspace_id: string;
  name: string;
  status: string;
  created_at?: string | null;
  steps?: SequenceStep[];
}

export interface DashboardWorkspace {
  id: string;
  name?: string | null;
  handle?: string | null;
  profile_name?: string | null;
}

export interface DashboardRevenue {
  today_cents: number;
  last_7_days_cents: number;
  prev_7_days_cents: number;
  last_30_days_cents: number;
  prev_30_days_cents: number;
  total_cents: number;
  currency: string;
}

export interface DashboardSubscribers {
  today: number;
  last_7_days: number;
  prev_7_days: number;
  last_30_days: number;
  prev_30_days: number;
  total: number;
}

export interface DashboardTopContentItem {
  id: string;
  type: "form" | "landing_page";
  name: string;
  status: string;
  updated_at?: string | null;
  subscribers: number;
  growth_pct?: number | null;
}

export interface DashboardBroadcast {
  id: string;
  subject: string;
  sent_at?: string | null;
  created_at?: string | null;
  status: string;
  recipients: number;
  sent_count: number;
  open_rate?: number | null;
  click_rate?: number | null;
  click_to_open_rate?: number | null;
}

export interface DashboardEmailPerformance {
  average_open_rate?: number | null;
  average_click_rate?: number | null;
  total_sent: number;
  period_days: number;
}

export interface DashboardData {
  workspace: DashboardWorkspace;
  revenue: DashboardRevenue;
  subscribers: DashboardSubscribers;
  top_content: DashboardTopContentItem[];
  activation?: {
    capture_created: boolean;
    capture_published: boolean;
    history_available: boolean;
  };
  recent_subscribers: Subscriber[];
  broadcasts: DashboardBroadcast[];
  email_performance: DashboardEmailPerformance;
  engagement_scores: Record<string, number>;
}

export interface ExperimentVariant {
  id: string;
  key: string;
  name: string;
  control: boolean;
  allocation_weight?: number;
  configuration: Record<string, unknown>;
}

export interface ExperimentDefinition {
  id: string;
  key: string;
  name: string;
  hypothesis: string;
  status: "draft" | "running" | "paused" | "completed";
  unit_type: "workspace";
  allocation_version: number;
  minimum_sample_size: number;
  feature_flag_key: string;
  metric_contract_key: string;
  eligibility_event_name: string;
  conversion_event_name: string;
  attribution_window_hours: number;
  starts_at?: string | null;
  ends_at?: string | null;
  variants: ExperimentVariant[];
}

export interface ExperimentAssignment {
  id: string;
  unit_type: "workspace";
  unit_id: string;
  allocation_version: number;
  assigned_at: string;
  eligible_at: string;
  exposed_at?: string | null;
  variant: ExperimentVariant;
}

export interface ActivationExperience {
  experiment: ExperimentDefinition;
  eligible: boolean;
  active: boolean;
  reason?: string | null;
  should_render_treatment: boolean;
  assignment?: ExperimentAssignment | null;
}

export interface ExperimentExposure {
  assignment_id: string;
  recorded: boolean;
  active: boolean;
  reason?: string | null;
  exposed_at?: string | null;
}

export interface GrowthReadoutVariant {
  id: string;
  key: string;
  control: boolean;
  assignment_count: number;
  exposure_count: number;
  mature_exposure_count?: number;
  pending_exposure_count?: number;
  conversion_count: number;
  conversion_rate: number;
}

export interface GrowthReadout {
  id: string;
  experiment_key: string;
  status: "insufficient_evidence" | "directional" | "decision_ready";
  window_start: string;
  window_end: string;
  generated_at: string;
  results: {
    metric_contract_key: string;
    attribution_window_hours: number;
    variants: GrowthReadoutVariant[];
    treatment_lift?: number | null;
  };
  limitations: string[];
}

export type GrowthScenarioKey =
  "new_creator" | "growing_creator" | "at_risk_creator";
export type GrowthRange = "7d" | "30d" | "90d";

export interface GrowthFunnelStage {
  key: string;
  label: string;
  count: number;
  definition: string;
  source_events: string[];
  metric_contract_key?: string | null;
  rate_from_previous: number;
  dropoff: number;
}

export interface GrowthCohort {
  cohort: string;
  eligible: number;
  activated: number;
  week_1_retained: number;
  week_4_retained: number;
  activation_rate: number;
  week_4_retention_rate: number;
}

export interface GrowthOpportunity {
  id: string;
  title: string;
  funnel_stage: string;
  reach: number;
  expected_impact: number;
  confidence: number;
  effort: number;
  score: number;
  experiment_key?: string | null;
  rationale: string;
}

export interface GrowthCommandCenterData {
  meta: {
    scenario: GrowthScenarioKey;
    scenario_label: string;
    description: string;
    range: GrowthRange;
    illustrative: boolean;
    generated_at: string;
  };
  overview: {
    eligible_workspaces: number;
    activation_rate: number;
    median_time_to_value_hours: number;
    week_4_retention_rate: number;
    monthly_revenue_cents: number;
  };
  funnel: GrowthFunnelStage[];
  cohorts: GrowthCohort[];
  opportunities: GrowthOpportunity[];
  active_experiment?: Pick<
    ExperimentDefinition,
    | "id"
    | "key"
    | "name"
    | "hypothesis"
    | "status"
    | "metric_contract_key"
    | "allocation_version"
    | "minimum_sample_size"
  > | null;
  current_readout?: Omit<GrowthReadout, "experiment_key"> | null;
  readout_history: Array<Omit<GrowthReadout, "experiment_key">>;
  metric_contracts: Array<Record<string, unknown>>;
  data_quality: {
    status: "ready" | "not_ready";
    ready_for_experiments: boolean;
    data_reliable: boolean;
    reasons: string[];
    checked_at: string;
    rollups: { consistent: boolean; difference_count: number };
  };
}

export interface KitPagination {
  has_previous_page: boolean;
  has_next_page: boolean;
  start_cursor: string;
  end_cursor: string;
  per_page: number;
}

export interface KitPage<T> {
  data: T[];
  pagination: KitPagination;
  meta?: {
    api_version: "v4";
    mode: "fixture" | "live";
    simulated: boolean;
    external_requests: boolean;
    attempts: number;
  };
}

export interface KitAccount {
  id: number | string;
  name: string;
  plan_type: string;
  primary_email_address: string;
  created_at: string;
  timezone: { name: string; friendly_name: string; utc_offset: string };
}

export interface KitFormRecord {
  id: number;
  name: string;
  created_at: string;
  type: "embed" | "hosted";
  format?: string | null;
  embed_js: string;
  embed_url: string;
  archived: boolean;
  uid: string;
}

export interface KitSubscriberRecord {
  id: number;
  first_name?: string | null;
  email_address: string;
  state: string;
  created_at: string;
  fields: Record<string, string>;
}

export interface KitBroadcastRecord {
  id: number;
  subject: string;
  created_at: string;
  public: boolean;
  send_at?: string | null;
  email_template: { id: number; name: string };
}

export interface PortfolioSimulationResult {
  status: string;
  simulated: boolean;
  external_requests: boolean;
  event_names: string[];
  readout_status?: string;
  attribution_window_hours?: number;
}

export interface SubscribersResponse {
  data: Subscriber[];
  meta: {
    total: number;
    page: number;
    per_page: number;
  };
}

export interface SubscriberAnalyticsSeries {
  day: string;
  new_subscribers: number;
  unsubscribes: number;
  net_new: number;
  total_subscribers: number;
  opens: number;
  clicks: number;
  emails_sent: number;
  failed: number;
  purchases: number;
  revenue_cents: number;
  bounces: number;
}

export interface SubscriberAnalyticsTotals {
  total_subscribers: number;
  active_subscribers: number;
  unsubscribed_subscribers: number;
  bounced_subscribers: number;
  new_subscribers: number;
  unsubscribes: number;
  emails_sent: number;
  opens: number;
  clicks: number;
  open_rate: number | null;
  click_rate: number | null;
  unsubscribe_rate: number | null;
  engaged_subscribers: number;
  customers: number;
  never_engaged: number;
  average_engagement_score: number | null;
  revenue_cents: number;
  purchases: number;
  refunds: number;
  refunded_cents: number;
  survey_responses: number;
  avg_order_value_cents: number | null;
  revenue_per_subscriber_cents: number | null;
  earliest_subscriber_at?: string | null;
  today: {
    new_subscribers: number;
    unsubscribes: number;
    revenue_cents: number;
    purchases: number;
  };
}

export interface SubscriberAnalytics {
  range: {
    start: string;
    end: string;
    days: number;
  };
  totals: SubscriberAnalyticsTotals;
  series: SubscriberAnalyticsSeries[];
}

export interface GrowContentSeriesPoint {
  day: string;
  subscribers: number;
  visitors: number;
}

export interface GrowContentItem {
  id: string;
  type: "form" | "landing_page";
  name: string;
  status: string;
  display_mode?: string | null;
  updated_at?: string | null;
  subscribers: number;
  visitors: number;
  conversion_rate: number;
}

export interface GrowContentReport {
  range: {
    start: string;
    end: string;
    days: number;
  };
  totals: {
    today: number;
    last_7_days: number;
    last_30_days: number;
    total: number;
  };
  series: GrowContentSeriesPoint[];
  items: GrowContentItem[];
}

export interface BroadcastAnalyticsSummary {
  range: {
    start: string;
    end: string;
    days: number;
  };
  current: {
    sent: number;
    open_rate: number | null;
    click_rate: number | null;
    revenue_cents: number;
  };
  previous: {
    sent: number;
    open_rate: number | null;
    click_rate: number | null;
    revenue_cents: number;
  };
  currency: string;
}

export interface BroadcastPerformance {
  id: string;
  subject?: string | null;
  sent_at?: string | null;
  delivered: number;
  opened: number;
  clicked: number;
  unsubscribed: number;
}

export interface RecommendationAnalyticsSummary {
  range: {
    start: string;
    end: string;
    days: number;
  };
  totals: {
    recommending_me: number;
    views: number;
    subscribers: number;
  };
  conversion_rate: number | null;
}

export interface CreatorProfileReport {
  range: {
    start: string;
    end: string;
    days: number;
  };
  totals: {
    views: number;
    subscribers: number;
  };
  conversion_rate: number | null;
}

export interface CreatorProfileData {
  profile: Record<string, unknown>;
  handle?: string | null;
  name?: string | null;
}

export interface ContentReportSeriesPoint {
  day: string;
  visitors: number;
  subscribers: number;
  conversion_rate: number;
}

export interface ContentReport {
  range: {
    start: string;
    end: string;
    days: number;
  };
  totals: {
    visitors: number;
    subscribers: number;
    conversion_rate: number;
  };
  series: ContentReportSeriesPoint[];
  referrers: Array<{ label: string; value: number }>;
  utm?: {
    source: Array<{ label: string; value: number }>;
    medium: Array<{ label: string; value: number }>;
    campaign: Array<{ label: string; value: number }>;
    term: Array<{ label: string; value: number }>;
    content: Array<{ label: string; value: number }>;
  };
}

export interface Recommendation {
  id: string;
  workspace_id: string;
  name: string;
  url?: string | null;
  status?: string | null;
  created_at?: string | null;
  metrics?: {
    views?: number;
    subscribers?: number;
    conversion_rate?: number;
  };
}

type ApiClientOptions = {
  workspaceId?: string | null;
  accessToken?: string | null;
};

export class ApiClient {
  private overrides: ApiClientOptions;

  constructor(overrides: ApiClientOptions = {}) {
    this.overrides = overrides;
  }

  private resolveWorkspaceId() {
    return (
      this.overrides.workspaceId ?? (isBrowser ? getStoredWorkspaceId() : null)
    );
  }

  private resolveAccessToken() {
    return (
      this.overrides.accessToken ?? (isBrowser ? getStoredAccessToken() : null)
    );
  }

  private async request<T>(
    endpoint: string,
    { anonymous, ...options }: RequestInit & { anonymous?: boolean } = {},
  ): Promise<T> {
    const headers = new Headers(options.headers || {});
    if (!anonymous) {
      const workspaceId = this.resolveWorkspaceId();
      if (workspaceId) headers.set("X-Workspace-ID", workspaceId);
      const accessToken = this.resolveAccessToken();
      if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    }
    if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
      ...(anonymous ? { credentials: "omit" } : {}),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      const message =
        payload?.error?.message ||
        payload?.message ||
        `API Error: ${response.statusText}`;
      const apiError = new Error(message) as Error & {
        status?: number;
        payload?: unknown;
      };
      apiError.status = response.status;
      apiError.payload = payload;
      throw apiError;
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
  }

  private async requestBlob(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<Blob> {
    const headers = new Headers(options.headers || {});
    const workspaceId = this.resolveWorkspaceId();
    if (workspaceId) {
      headers.set("X-Workspace-ID", workspaceId);
    }
    const accessToken = this.resolveAccessToken();
    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      const message =
        payload?.error?.message ||
        payload?.message ||
        `API Error: ${response.statusText}`;
      const apiError = new Error(message) as Error & {
        status?: number;
        payload?: unknown;
      };
      apiError.status = response.status;
      apiError.payload = payload;
      throw apiError;
    }

    return response.blob();
  }

  // Broadcasts
  async getBroadcasts(): Promise<Broadcast[]> {
    return this.request<Broadcast[]>("/broadcasts");
  }

  async getBroadcast(id: string): Promise<Broadcast> {
    return this.request<Broadcast>(`/broadcasts/${id}`);
  }

  async getBroadcastSummary(
    params: { start?: string; end?: string } = {},
  ): Promise<BroadcastAnalyticsSummary> {
    const query = new URLSearchParams();
    if (params.start) query.set("start", params.start);
    if (params.end) query.set("end", params.end);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    const response = await this.request<{ data: BroadcastAnalyticsSummary }>(
      `/analytics/broadcasts${suffix}`,
    );
    return response.data;
  }

  async getLatestBroadcastPerformance(): Promise<BroadcastPerformance | null> {
    const response = await this.request<{ data: BroadcastPerformance | null }>(
      "/analytics/broadcasts/latest",
    );
    return response.data;
  }

  async getRecommendationStats(
    params: { start?: string; end?: string } = {},
  ): Promise<RecommendationAnalyticsSummary> {
    const query = new URLSearchParams();
    if (params.start) query.set("start", params.start);
    if (params.end) query.set("end", params.end);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    const response = await this.request<{
      data: RecommendationAnalyticsSummary;
    }>(`/analytics/recommendations${suffix}`);
    return response.data;
  }

  async getCreatorProfileReports(
    params: { start?: string; end?: string } = {},
  ): Promise<CreatorProfileReport> {
    const query = new URLSearchParams();
    if (params.start) query.set("start", params.start);
    if (params.end) query.set("end", params.end);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    const response = await this.request<{ data: CreatorProfileReport }>(
      `/creator_profile/reports${suffix}`,
    );
    return response.data;
  }

  async getRecommendations(
    params: { status?: string; start?: string; end?: string } = {},
  ): Promise<{
    data: Recommendation[];
    meta?: Record<string, unknown>;
  }> {
    const query = new URLSearchParams();
    if (params.status) query.set("status", params.status);
    if (params.start) query.set("start", params.start);
    if (params.end) query.set("end", params.end);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return this.request(`/recommendations${suffix}`);
  }

  async createRecommendation(params: {
    name: string;
    url?: string;
    status?: string;
  }): Promise<Recommendation> {
    const response = await this.request<{ data: Recommendation }>(
      "/recommendations",
      {
        method: "POST",
        body: JSON.stringify({
          recommendation: {
            recommended_creator_name: params.name,
            recommended_creator_url: params.url,
            status: params.status,
          },
        }),
      },
    );
    return response.data;
  }

  async updateRecommendation(
    id: string,
    params: { name?: string; url?: string; status?: string },
  ): Promise<Recommendation> {
    const response = await this.request<{ data: Recommendation }>(
      `/recommendations/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          recommendation: {
            recommended_creator_name: params.name,
            recommended_creator_url: params.url,
            status: params.status,
          },
        }),
      },
    );
    return response.data;
  }

  async deleteRecommendation(id: string): Promise<void> {
    return this.request<void>(`/recommendations/${id}`, {
      method: "DELETE",
    });
  }

  async createBroadcast(params: CreateBroadcastParams): Promise<Broadcast> {
    return this.request<Broadcast>("/broadcasts", {
      method: "POST",
      body: JSON.stringify({ broadcast: params }),
    });
  }

  async updateBroadcast(
    id: string,
    params: UpdateBroadcastParams,
  ): Promise<Broadcast> {
    return this.request<Broadcast>(`/broadcasts/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ broadcast: params }),
    });
  }

  async deleteBroadcast(id: string): Promise<void> {
    return this.request<void>(`/broadcasts/${id}`, {
      method: "DELETE",
    });
  }

  async reviewBroadcast(id: string, audience: BroadcastAudience): Promise<BroadcastReview> {
    const response = await this.request<{ data: BroadcastReview }>(`/broadcasts/${id}/review`, {
      method: "POST",
      body: JSON.stringify({ audience }),
    });
    return response.data;
  }

  async sendBroadcast(
    id: string,
    { audience, reviewRevision, scheduledFor, idempotencyKey = broadcastSendKey(id, audience, reviewRevision, scheduledFor) }: BroadcastSendInput,
  ): Promise<BroadcastSendResult> {
    return this.request(`/broadcasts/${id}/send`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ audience, review_revision: reviewRevision, scheduled_for: scheduledFor }),
    });
  }

  // Forms
  async createForm(params: CreateFormParams): Promise<Form> {
    const response = await this.request<{ data: Form }>("/forms", {
      method: "POST",
      body: JSON.stringify({ form: params }),
    });
    return response.data;
  }

  async updateForm(id: string, params: UpdateFormParams): Promise<Form> {
    const response = await this.request<{ data: Form }>(`/forms/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ form: params }),
    });
    return response.data;
  }

  async getForm(id: string): Promise<Form> {
    const response = await this.request<{ data: Form }>(`/forms/${id}`);
    return response.data;
  }

  async publishForm(id: string): Promise<Form> {
    const response = await this.request<{ data: Form }>(
      `/forms/${id}/publish`,
      {
        method: "POST",
      },
    );
    return response.data;
  }

  async unpublishForm(id: string): Promise<Form> {
    const response = await this.request<{ data: Form }>(
      `/forms/${id}/unpublish`,
      {
        method: "POST",
      },
    );
    return response.data;
  }

  async getFormReports(
    id: string,
    params: { start?: string; end?: string } = {},
  ): Promise<ContentReport> {
    const query = new URLSearchParams();
    if (params.start) query.set("start", params.start);
    if (params.end) query.set("end", params.end);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    const response = await this.request<{ data: ContentReport }>(
      `/forms/${id}/reports${suffix}`,
    );
    return response.data;
  }

  async deleteForm(id: string): Promise<void> {
    await this.request(`/forms/${id}`, { method: "DELETE" });
  }

  // Landing pages
  async createLandingPage(
    params: CreateLandingPageParams,
  ): Promise<LandingPage> {
    const response = await this.request<{ data: LandingPage }>(
      "/landing_pages",
      {
        method: "POST",
        body: JSON.stringify({ landing_page: params }),
      },
    );
    return response.data;
  }

  async updateLandingPage(
    id: string,
    params: UpdateLandingPageParams,
  ): Promise<LandingPage> {
    const response = await this.request<{ data: LandingPage }>(
      `/landing_pages/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ landing_page: params }),
      },
    );
    return response.data;
  }

  async getLandingPage(id: string): Promise<LandingPage> {
    const response = await this.request<{ data: LandingPage }>(
      `/landing_pages/${id}`,
    );
    return response.data;
  }

  async publishLandingPage(id: string): Promise<LandingPage> {
    const response = await this.request<{ data: LandingPage }>(
      `/landing_pages/${id}/publish`,
      { method: "POST" },
    );
    return response.data;
  }

  async unpublishLandingPage(id: string): Promise<LandingPage> {
    const response = await this.request<{ data: LandingPage }>(
      `/landing_pages/${id}/unpublish`,
      { method: "POST" },
    );
    return response.data;
  }

  async getLandingPageReports(
    id: string,
    params: { start?: string; end?: string } = {},
  ): Promise<ContentReport> {
    const query = new URLSearchParams();
    if (params.start) query.set("start", params.start);
    if (params.end) query.set("end", params.end);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    const response = await this.request<{ data: ContentReport }>(
      `/landing_pages/${id}/reports${suffix}`,
    );
    return response.data;
  }

  async deleteLandingPage(id: string): Promise<void> {
    await this.request(`/landing_pages/${id}`, { method: "DELETE" });
  }

  // Templates
  async getTemplates(
    params: {
      type?: string;
      q?: string;
      page?: number;
      per_page?: number;
    } = {},
  ): Promise<Template[]> {
    const searchParams = new URLSearchParams();
    if (params.type) searchParams.set("type", params.type);
    if (params.q) searchParams.set("q", params.q);
    if (params.page) searchParams.set("page", String(params.page));
    if (params.per_page) searchParams.set("per_page", String(params.per_page));
    const query = searchParams.toString();
    const response = await this.request<{ data: Template[] }>(
      `/templates${query ? `?${query}` : ""}`,
    );
    return response.data;
  }

  async getTemplate(id: string): Promise<Template> {
    const response = await this.request<{ data: Template }>(`/templates/${id}`);
    return response.data;
  }

  async createTemplate(params: CreateTemplateParams): Promise<Template> {
    const response = await this.request<{ data: Template }>("/templates", {
      method: "POST",
      body: JSON.stringify({ template: params }),
    });
    return response.data;
  }

  async createMediaAsset(params: {
    file?: File;
    url?: string;
    kind?: string;
  }): Promise<MediaAsset> {
    const formData = new FormData();
    if (params.file) {
      formData.append("file", params.file);
    }
    if (params.url) {
      formData.append("url", params.url);
    }
    if (params.kind) {
      formData.append("kind", params.kind);
    }
    const response = await this.request<{ data: MediaAsset }>("/media_assets", {
      method: "POST",
      body: formData,
    });
    return response.data;
  }

  async searchUnsplash(params: {
    query: string;
    page?: number;
    per_page?: number;
  }): Promise<UnsplashSearchResponse> {
    const searchParams = new URLSearchParams();
    searchParams.set("query", params.query);
    if (params.page) searchParams.set("page", String(params.page));
    if (params.per_page) searchParams.set("per_page", String(params.per_page));
    const response = await this.request<{ data: UnsplashSearchResponse }>(
      `/unsplash/search?${searchParams.toString()}`,
    );
    return response.data;
  }

  async getGrowContent(
    params: {
      start?: string;
      end?: string;
      range?: number;
      type?: string;
    } = {},
  ): Promise<GrowContentReport> {
    const searchParams = new URLSearchParams();
    if (params.start) searchParams.set("start", params.start);
    if (params.end) searchParams.set("end", params.end);
    if (params.range) searchParams.set("range", String(params.range));
    if (params.type) searchParams.set("type", params.type);
    const query = searchParams.toString();
    const response = await this.request<{ data: GrowContentReport }>(
      `/grow/content${query ? `?${query}` : ""}`,
    );
    return response.data;
  }

  // Subscribers
  async getSubscriber(id: string): Promise<Subscriber> {
    const response = await this.request<{ data: Subscriber }>(
      `/subscribers/${id}`,
    );
    return response.data;
  }

  async getSubscribers(
    params: {
      status?: string;
      q?: string;
      page?: number;
      per_page?: number;
      created_from?: string;
      created_to?: string;
      never_engaged?: boolean;
    } = {},
  ): Promise<SubscribersResponse> {
    const searchParams = new URLSearchParams();
    if (params.status) searchParams.set("status", params.status);
    if (params.q) searchParams.set("q", params.q);
    if (params.page) searchParams.set("page", String(params.page));
    if (params.per_page) searchParams.set("per_page", String(params.per_page));
    if (params.created_from)
      searchParams.set("created_from", params.created_from);
    if (params.created_to) searchParams.set("created_to", params.created_to);
    if (params.never_engaged) searchParams.set("never_engaged", "true");
    const query = searchParams.toString();
    return this.request<SubscribersResponse>(
      `/subscribers${query ? `?${query}` : ""}`,
    );
  }

  async createSubscriber(params: {
    email: string;
    name?: string;
    first_name?: string;
    last_name?: string;
    status?: string;
    signup_source?: string;
    custom_fields?: Record<string, string>;
    utm?: Record<string, string>;
  }): Promise<{ subscriber: Subscriber; meta?: { created?: boolean } }> {
    const response = await this.request<{
      data: Subscriber;
      meta?: { created?: boolean };
    }>("/subscribers", {
      method: "POST",
      body: JSON.stringify(params),
    });
    return { subscriber: response.data, meta: response.meta };
  }

  async getSubscriberAnalytics(
    params: { start?: string; end?: string } = {},
  ): Promise<SubscriberAnalytics> {
    const searchParams = new URLSearchParams();
    if (params.start) searchParams.set("start", params.start);
    if (params.end) searchParams.set("end", params.end);
    const query = searchParams.toString();
    const response = await this.request<{ data: SubscriberAnalytics }>(
      `/subscribers/analytics${query ? `?${query}` : ""}`,
    );
    return response.data;
  }

  async getSubscriberTags(subscriberId: string): Promise<SubscriberTag[]> {
    const response = await this.request<{ data: SubscriberTag[] }>(
      `/subscribers/${subscriberId}/tags`,
    );
    return response.data;
  }

  async getSubscriberSegments(
    subscriberId: string,
  ): Promise<SubscriberSegment[]> {
    const response = await this.request<{ data: SubscriberSegment[] }>(
      `/subscribers/${subscriberId}/segments`,
    );
    return response.data;
  }

  async getSubscriberEmailHistory(
    subscriberId: string,
    params: { page?: number; per_page?: number } = {},
  ): Promise<{
    data: SubscriberEmailHistoryItem[];
    meta?: Record<string, unknown>;
  }> {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set("page", String(params.page));
    if (params.per_page) searchParams.set("per_page", String(params.per_page));
    const query = searchParams.toString();
    return this.request(
      `/subscribers/${subscriberId}/email_history${query ? `?${query}` : ""}`,
    );
  }

  async getSubscriberPurchases(
    subscriberId: string,
  ): Promise<SubscriberPurchase[]> {
    const response = await this.request<{ data: SubscriberPurchase[] }>(
      `/subscribers/${subscriberId}/purchases`,
    );
    return response.data;
  }

  async exportSubscribers(
    params: {
      status?: string;
      q?: string;
      created_from?: string;
      created_to?: string;
      source_type?: "form" | "landing_page";
      source_id?: string;
    } = {},
  ): Promise<Blob> {
    const searchParams = new URLSearchParams();
    if (params.status) searchParams.set("status", params.status);
    if (params.q) searchParams.set("q", params.q);
    if (params.created_from)
      searchParams.set("created_from", params.created_from);
    if (params.created_to) searchParams.set("created_to", params.created_to);
    if (params.source_type) searchParams.set("source_type", params.source_type);
    if (params.source_id) searchParams.set("source_id", params.source_id);
    const query = searchParams.toString();
    return this.requestBlob(`/subscribers/export${query ? `?${query}` : ""}`);
  }

  async importSubscribers(
    file: File,
  ): Promise<{ created: number; updated: number; invalid: number }> {
    const formData = new FormData();
    formData.append("file", file);
    const response = await this.request<{
      data: { created: number; updated: number; invalid: number };
    }>("/subscribers/import", {
      method: "POST",
      body: formData,
    });
    return response.data;
  }

  async bulkSubscribers(params: {
    action: string;
    subscriber_ids: string[];
    tag_id?: string;
  }): Promise<{ updated?: number; deleted?: number; action: string }> {
    const response = await this.request<{
      data: { updated?: number; deleted?: number; action: string };
    }>("/subscribers/bulk", {
      method: "POST",
      body: JSON.stringify({
        bulk_action: params.action,
        subscriber_ids: params.subscriber_ids,
        tag_id: params.tag_id,
      }),
    });
    return response.data;
  }

  // Tags
  async getTags(): Promise<Tag[]> {
    const response = await this.request<{ data: Tag[] }>("/tags");
    return response.data;
  }

  async createTag(params: { name: string; color?: string }): Promise<Tag> {
    const response = await this.request<{ data: Tag }>("/tags", {
      method: "POST",
      body: JSON.stringify({ tag: params }),
    });
    return response.data;
  }

  async updateTag(
    id: string,
    params: { name?: string; color?: string },
  ): Promise<Tag> {
    const response = await this.request<{ data: Tag }>(`/tags/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ tag: params }),
    });
    return response.data;
  }

  async deleteTag(id: string): Promise<void> {
    return this.request<void>(`/tags/${id}`, { method: "DELETE" });
  }

  // Segments
  async getSegments(): Promise<Segment[]> {
    const response = await this.request<{ data: Segment[] }>("/segments");
    return response.data;
  }

  async getSegment(id: string): Promise<Segment> {
    const response = await this.request<{ data: Segment }>(`/segments/${id}`);
    return response.data;
  }

  async createSegment(params: {
    name: string;
    rules: SegmentRules;
  }): Promise<Segment> {
    const response = await this.request<{ data: Segment }>("/segments", {
      method: "POST",
      body: JSON.stringify({ segment: params }),
    });
    return response.data;
  }

  async updateSegment(
    id: string,
    params: { name?: string; rules?: SegmentRules },
  ): Promise<Segment> {
    const response = await this.request<{ data: Segment }>(`/segments/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ segment: params }),
    });
    return response.data;
  }

  async previewSegment(id: string): Promise<{ estimated_count: number }> {
    const response = await this.request<{ data: { estimated_count: number } }>(
      `/segments/${id}/preview`,
      {
        method: "POST",
      },
    );
    return response.data;
  }

  async previewSegmentRules(
    rules: SegmentRules,
  ): Promise<{ estimated_count: number }> {
    const response = await this.request<{ data: { estimated_count: number } }>(
      "/segments/preview",
      {
        method: "POST",
        body: JSON.stringify({ rules }),
      },
    );
    return response.data;
  }

  // Settings
  async getSettings(): Promise<WorkspaceSettings> {
    const response = await this.request<{ data: WorkspaceSettings }>(
      "/settings",
    );
    return response.data;
  }

  async updateSettings(
    settings: WorkspaceSettings,
  ): Promise<WorkspaceSettings> {
    const response = await this.request<{ data: WorkspaceSettings }>(
      "/settings",
      {
        method: "PATCH",
        body: JSON.stringify({ settings }),
      },
    );
    return response.data;
  }

  // Integrations
  async getIntegrations(): Promise<Integration[]> {
    const response = await this.request<{ data: Integration[] }>(
      "/integrations",
    );
    return response.data;
  }

  async connectIntegration(provider: string): Promise<Integration> {
    const response = await this.request<{ data: Integration }>(
      `/integrations/${provider}/connect`,
      { method: "POST" },
    );
    return response.data;
  }

  async deleteIntegration(id: string): Promise<void> {
    return this.request<void>(`/integrations/${id}`, { method: "DELETE" });
  }

  // Webhooks
  async getWebhookEndpoints(): Promise<WebhookEndpoint[]> {
    const response = await this.request<{ data: WebhookEndpoint[] }>(
      "/webhook_endpoints",
    );
    return response.data;
  }

  async createWebhookEndpoint(params: {
    url: string;
    events: string[];
    status?: string;
  }): Promise<WebhookEndpoint> {
    const response = await this.request<{ data: WebhookEndpoint }>(
      "/webhook_endpoints",
      {
        method: "POST",
        body: JSON.stringify({ webhook_endpoint: params }),
      },
    );
    return response.data;
  }

  async updateWebhookEndpoint(
    id: string,
    params: { url?: string; events?: string[]; status?: string },
  ): Promise<WebhookEndpoint> {
    const response = await this.request<{ data: WebhookEndpoint }>(
      `/webhook_endpoints/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ webhook_endpoint: params }),
      },
    );
    return response.data;
  }

  async deleteWebhookEndpoint(id: string): Promise<void> {
    return this.request<void>(`/webhook_endpoints/${id}`, { method: "DELETE" });
  }

  // Events
  async trackEvent(params: {
    event_id: string;
    event_name?: string;
    event_type: string;
    schema_version?: number;
    workspace_id?: string;
    subscriber_id?: string;
    content_type?: string;
    content_id?: string;
    occurred_at: string;
    properties?: Record<string, unknown>;
  }): Promise<{ status: string; job_id?: string }> {
    return this.request<{ status: string; job_id?: string }>("/events", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  // Notifications
  async getNotifications(): Promise<Notification[]> {
    const response = await this.request<{ data: Notification[] }>(
      "/notifications",
    );
    return response.data;
  }

  async markNotificationRead(
    id: string,
    read: boolean = true,
  ): Promise<Notification> {
    const response = await this.request<{ data: Notification }>(
      `/notifications/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ read_at: read }),
      },
    );
    return response.data;
  }

  async clearNotifications(): Promise<void> {
    return this.request<void>("/notifications/clear", { method: "POST" });
  }

  // Sequences
  async getSequences(): Promise<Sequence[]> {
    const response = await this.request<{ data: Sequence[] }>("/sequences");
    return response.data;
  }

  async getSequence(id: string): Promise<Sequence> {
    const response = await this.request<{ data: Sequence }>(`/sequences/${id}`);
    return response.data;
  }

  async createSequence(params: {
    name: string;
    status?: string;
    steps?: SequenceStep[];
  }): Promise<Sequence> {
    const response = await this.request<{ data: Sequence }>("/sequences", {
      method: "POST",
      body: JSON.stringify({ sequence: params }),
    });
    return response.data;
  }

  async updateSequence(
    id: string,
    params: { name?: string; status?: string; steps?: SequenceStep[] },
  ): Promise<Sequence> {
    const response = await this.request<{ data: Sequence }>(
      `/sequences/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify({ sequence: params }),
      },
    );
    return response.data;
  }

  async deleteSequence(id: string): Promise<void> {
    return this.request<void>(`/sequences/${id}`, { method: "DELETE" });
  }

  // Creator profile
  async getCreatorProfile(): Promise<CreatorProfileData> {
    const response = await this.request<{ data: CreatorProfileData }>(
      "/creator_profile",
    );
    return response.data;
  }

  async updateCreatorProfile(
    profile: Record<string, unknown>,
  ): Promise<CreatorProfileData> {
    const response = await this.request<{ data: CreatorProfileData }>(
      "/creator_profile",
      {
        method: "PATCH",
        body: JSON.stringify({ profile }),
      },
    );
    return response.data;
  }

  async getPublicCreatorProfile(handle: string): Promise<CreatorProfileData> {
    const response = await this.request<{ data: CreatorProfileData }>(
      `/public/creator_profiles/${encodeURIComponent(handle)}`,
      { anonymous: true },
    );
    return response.data;
  }

  async getPublicLandingPage(reference: string) {
    const response = await this.request<{ data: Omit<LandingPage, "workspace_id"> }>(
      `/public/landing_pages/${encodeURIComponent(reference)}`,
      { anonymous: true },
    );
    return response.data;
  }

  async getPublicForm(id: string) {
    const response = await this.request<{ data: Omit<Form, "workspace_id"> }>(
      `/public/forms/${encodeURIComponent(id)}`,
      { anonymous: true },
    );
    return response.data;
  }

  async submitForm(
    id: string,
    params: {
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
  }> {
    const response = await this.request<{
      data: { id: string; form_id: string; subscriber_id?: string | null };
    }>(`/forms/${encodeURIComponent(id)}/submissions`, {
      method: "POST",
      body: JSON.stringify(params),
      anonymous: true,
    });
    return response.data;
  }

  async submitLandingPage(
    id: string,
    params: {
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
  }> {
    const response = await this.request<{
      data: {
        id: string;
        landing_page_id: string;
        subscriber_id?: string | null;
      };
    }>(`/landing_pages/${encodeURIComponent(id)}/submissions`, {
      method: "POST",
      body: JSON.stringify(params),
      anonymous: true,
    });
    return response.data;
  }

  async getIntegrationHealth(
    workflow: IntegrationHealthWorkflow,
    receiptCursor?: string,
    includeOperations?: boolean,
  ) {
    const query = new URLSearchParams();
    if (receiptCursor) query.set("receipt_cursor", receiptCursor);
    if (includeOperations) query.set("include_operations", "true");
    const response = await this.request<{ data: unknown }>(
      `/${workflow.replaceAll("-", "_")}${query.size ? `?${query}` : ""}`,
      { cache: "no-store" },
    );
    return welcomeSequenceHealthSchema.parse(response.data);
  }

  async runIntegrationHealthCommand(
    workflow: IntegrationHealthWorkflow,
    command: WelcomeSequenceCommand,
    receiptCursor?: string,
  ) {
    const response = await this.request<{ data: unknown }>(
      `/${workflow.replaceAll("-", "_")}`,
      { method: "POST", body: JSON.stringify({ ...command, receipt_cursor: receiptCursor }) },
    );
    return welcomeSequenceHealthSchema.parse(response.data);
  }

  // Dashboard
  async getDashboard(): Promise<DashboardData> {
    const response = await this.request<{ data: DashboardData }>("/dashboard");
    return response.data;
  }

  async assignExperiment(key: string): Promise<ActivationExperience> {
    const response = await this.request<{ data: ActivationExperience }>(
      `/experiments/${encodeURIComponent(key)}/assignment`,
      { method: "POST" },
    );
    return response.data;
  }

  async recordExperimentExposure(
    key: string,
    assignmentId: string,
  ): Promise<ExperimentExposure> {
    const response = await this.request<{ data: ExperimentExposure }>(
      `/experiments/${encodeURIComponent(key)}/exposure`,
      {
        method: "POST",
        body: JSON.stringify({ assignment_id: assignmentId }),
      },
    );
    return response.data;
  }

  async getExperimentReadout(key: string): Promise<GrowthReadout> {
    const response = await this.request<{ data: GrowthReadout }>(
      `/experiments/${encodeURIComponent(key)}/readout`,
    );
    return response.data;
  }

  async getGrowthCommandCenter(
    scenario: GrowthScenarioKey | undefined,
    range: GrowthRange,
  ): Promise<GrowthCommandCenterData> {
    const query = new URLSearchParams({ range });
    if (scenario) query.set("scenario", scenario);
    const response = await this.request<{ data: GrowthCommandCenterData }>(
      `/growth/command-center?${query}`,
    );
    return response.data;
  }

  async getKitAccount(): Promise<KitAccount> {
    const response = await this.request<{
      data: { user: { email: string }; account: KitAccount };
    }>("/kit/account");
    return response.data.account;
  }

  async getKitForms(
    input: {
      after?: string;
      before?: string;
      perPage?: number;
    } = {},
  ): Promise<KitPage<KitFormRecord>> {
    return this.getKitCollection<KitFormRecord>("forms", input);
  }

  async getKitSubscribers(
    input: {
      after?: string;
      before?: string;
      perPage?: number;
    } = {},
  ): Promise<KitPage<KitSubscriberRecord>> {
    return this.getKitCollection<KitSubscriberRecord>("subscribers", input);
  }

  async getKitBroadcasts(
    input: {
      after?: string;
      before?: string;
      perPage?: number;
    } = {},
  ): Promise<KitPage<KitBroadcastRecord>> {
    return this.getKitCollection<KitBroadcastRecord>("broadcasts", input);
  }

  private getKitCollection<T>(
    resource: string,
    input: { after?: string; before?: string; perPage?: number },
  ): Promise<KitPage<T>> {
    const query = new URLSearchParams();
    if (input.after) query.set("after", input.after);
    if (input.before) query.set("before", input.before);
    if (input.perPage) query.set("per_page", String(input.perPage));
    const suffix = query.size ? `?${query}` : "";
    return this.request<KitPage<T>>(`/kit/${resource}${suffix}`);
  }

  async simulateRetention(): Promise<PortfolioSimulationResult> {
    const response = await this.request<{
      data: {
        simulated: boolean;
        external_requests: boolean;
        event_ids: string[];
        readout: {
          status: string;
          results: { attribution_window_hours: number };
        };
      };
    }>("/growth/retention/reactivate", { method: "POST" });
    return {
      status: "completed",
      simulated: response.data.simulated,
      external_requests: response.data.external_requests,
      event_names: ["creator_reactivated"],
      readout_status: response.data.readout.status,
      attribution_window_hours:
        response.data.readout.results.attribution_window_hours,
    };
  }

  async simulateBilling(
    operation: "preview" | "upgrade",
    planKey: string,
    idempotencyKey: string,
  ): Promise<PortfolioSimulationResult> {
    const response = await this.request<{
      data: {
        status: string;
        simulated: boolean;
        external_requests: boolean;
      };
    }>(`/growth/monetization/${operation}`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ plan_key: planKey }),
    });
    return {
      status: response.data.status,
      simulated: response.data.simulated,
      external_requests: response.data.external_requests,
      event_names:
        operation === "preview"
          ? ["billing_plan_viewed"]
          : ["billing_upgrade_started", "billing_upgrade_completed"],
    };
  }

  async updateFeatureFlag(
    key: string,
    attributes: { enabled?: boolean; kill_switch?: boolean },
  ) {
    const response = await this.request<{
      data: {
        key: string;
        enabled: boolean;
        kill_switch: boolean;
        effective: boolean;
        reason?: string | null;
      };
    }>(`/feature_flags/${encodeURIComponent(key)}`, {
      method: "PATCH",
      body: JSON.stringify(attributes),
    });
    return response.data;
  }

  async login(email: string, password: string): Promise<AuthSession> {
    const response = await this.request<{ data: AuthSession }>("/sessions", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    const session = response.data;
    this.persistSession(session);
    return session;
  }

  logout() {
    const accessToken = this.resolveAccessToken();
    clearSessionStorage();
    if (accessToken) {
      void fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => undefined);
    }
  }

  async getCurrentUser(): Promise<AuthSession> {
    const response = await this.request<{ data: AuthSession }>("/current_user");
    const session = response.data;
    this.persistSession(session);
    return session;
  }

  private persistSession(session: AuthSession) {
    if (!session?.user?.id) return;

    writeStorage(USER_ID_STORAGE_KEY, session.user.id);
    writeStorage(USER_NAME_STORAGE_KEY, session.user.name?.trim() || null);
    writeStorage(USER_EMAIL_STORAGE_KEY, session.user.email?.trim() || null);
    if (session.access_token) {
      writeStorage(ACCESS_TOKEN_STORAGE_KEY, session.access_token);
    }
    const workspaceId = session.workspaces?.[0]?.id || null;
    if (workspaceId) {
      writeStorage(WORKSPACE_ID_STORAGE_KEY, workspaceId);
    }
    writeCookie(USER_ID_COOKIE_KEY, session.user.id);
    if (workspaceId) {
      writeCookie(WORKSPACE_ID_COOKIE_KEY, workspaceId);
    }
  }

  async createUser(params: {
    email: string;
    name?: string;
    password: string;
  }): Promise<UserRecord> {
    return this.request<UserRecord>("/users", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
}

export const api = new ApiClient();
