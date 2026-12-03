import type {
  ActivationExperience,
  Broadcast,
  BroadcastSendResult,
  CreatorProfileData,
  CreatorProfileReport,
  DashboardData,
  Form,
  GrowContentReport,
  GrowthReadout,
  Integration,
  LandingPage,
  Notification,
  Recommendation,
  RecommendationAnalyticsSummary,
  Segment,
  Sequence,
  Subscriber,
  SubscriberAnalytics,
  Tag,
  Template,
  WebhookEndpoint,
  WorkspaceSettings,
} from "@/lib/api";
import { DEMO_BROADCASTS } from "@/lib/demo/broadcasts";
import type { DemoBroadcastSchedule } from "@/lib/demo/broadcastDelivery";

export const DEMO_SCHEMA_VERSION = 7;

export interface DemoState {
  schemaVersion: number;
  scenario: "new_creator" | "growing_creator" | "at_risk_creator";
  createdAt: string;
  updatedAt: string;
  dashboard: DashboardData;
  subscribers: Subscriber[];
  subscriberAnalytics: SubscriberAnalytics;
  creatorProfile: CreatorProfileData;
  creatorProfileReport: CreatorProfileReport;
  workspaceSettings: WorkspaceSettings;
  growthContent: GrowContentReport;
  templates: Template[];
  forms: Form[];
  landingPages: LandingPage[];
  recommendations: Recommendation[];
  recommendationStats: RecommendationAnalyticsSummary;
  broadcasts: Broadcast[];
  broadcastSchedules?: Record<string, DemoBroadcastSchedule>;
  broadcastSends?: Record<
    string,
    { fingerprint: string; result: BroadcastSendResult }
  >;
  sequences: Sequence[];
  integrations: Integration[];
  webhookEndpoints: WebhookEndpoint[];
  tags: Tag[];
  segments: Segment[];
  notifications: Notification[];
  activationExperiment: ActivationExperience;
  activationReadout: GrowthReadout;
}

const FIXED_NOW = "2026-07-03T12:00:00.000Z";

const firstNames = [
  "Maya",
  "Jordan",
  "Samira",
  "Theo",
  "Avery",
  "Nora",
  "Mateo",
  "Priya",
  "Elias",
  "Zoe",
  "Jonah",
  "Leila",
];
const lastNames = [
  "Chen",
  "Brooks",
  "Patel",
  "Martin",
  "Nguyen",
  "Williams",
  "Garcia",
  "Shah",
  "Johnson",
  "Kim",
  "Rivera",
  "Hassan",
];
const signupSources = [
  "Creator growth checklist",
  "The Sunday Dispatch",
  "Recommendation network",
  "Five-day creator course",
];

const createSeedSubscriber = (index: number): Subscriber => {
  const firstName = firstNames[index % firstNames.length];
  const lastName =
    lastNames[Math.floor(index / firstNames.length) % lastNames.length];
  const createdAt = new Date(
    Date.parse(FIXED_NOW) -
      (index % 540) * 86_400_000 -
      (index % 12) * 3_600_000,
  ).toISOString();
  const sentCount = 4 + (index % 22);
  const openCount =
    index >= 26 && index % 13 === 0
      ? 0
      : Math.min(
          sentCount,
          Math.floor(sentCount * (0.34 + (index % 5) * 0.07)),
        );
  const clickCount = Math.min(
    openCount,
    Math.floor(openCount * (0.08 + (index % 4) * 0.03)),
  );

  return {
    id: `demo-subscriber-${index + 1}`,
    workspace_id: "demo-workspace",
    email: `${firstName}.${lastName}.${index + 1}@example.test`.toLowerCase(),
    first_name: firstName,
    last_name: lastName,
    name: `${firstName} ${lastName}`,
    status:
      index % 41 === 0
        ? "bounced"
        : index % 17 === 0
          ? "unsubscribed"
          : "active",
    signup_source: signupSources[index % signupSources.length],
    sent_count: sentCount,
    open_count: openCount,
    click_count: clickCount,
    open_rate: sentCount ? openCount / sentCount : 0,
    click_rate: sentCount ? clickCount / sentCount : 0,
    last_opened_at: openCount ? createdAt : null,
    last_clicked_at: clickCount ? createdAt : null,
    created_at: createdAt,
    updated_at: createdAt,
  };
};

const createSeedSubscribers = () =>
  Array.from({ length: 4_286 }, (_, index) => createSeedSubscriber(index));

const createSubscriberAnalytics = (): SubscriberAnalytics => {
  const series = Array.from({ length: 30 }, (_, index) => {
    const day = new Date(Date.UTC(2026, 5, 4 + index)).toISOString();
    const newSubscribers = 12 + ((index * 7) % 18);
    const unsubscribes = 1 + ((index * 3) % 5);
    const emailsSent = 3_680 + index * 19;
    const opens = Math.round(emailsSent * (0.43 + (index % 4) * 0.012));
    const clicks = Math.round(emailsSent * (0.061 + (index % 3) * 0.006));

    return {
      day,
      new_subscribers: newSubscribers,
      unsubscribes,
      net_new: newSubscribers - unsubscribes,
      total_subscribers: 3_804 + index * 16,
      opens,
      clicks,
      emails_sent: emailsSent,
      failed: 5 + (index % 4),
      purchases: 2 + (index % 6),
      revenue_cents: 4_800 + index * 175,
      bounces: 2 + (index % 3),
    };
  });

  return {
    range: {
      start: series[0].day,
      end: series[series.length - 1].day,
      days: series.length,
    },
    totals: {
      total_subscribers: 4_286,
      active_subscribers: 3_932,
      unsubscribed_subscribers: 252,
      bounced_subscribers: 102,
      new_subscribers: 538,
      unsubscribes: 84,
      emails_sent: 121_760,
      opens: 55_764,
      clicks: 8_889,
      open_rate: 0.458,
      click_rate: 0.073,
      unsubscribe_rate: 0.0069,
      engaged_subscribers: 3_714,
      customers: 318,
      never_engaged: 286,
      average_engagement_score: 3.62,
      revenue_cents: 248_600,
      purchases: 109,
      refunds: 3,
      refunded_cents: 8_700,
      survey_responses: 48,
      avg_order_value_cents: 2_281,
      revenue_per_subscriber_cents: 58,
      earliest_subscriber_at: "2025-01-09T12:00:00.000Z",
      today: {
        new_subscribers: 18,
        unsubscribes: 2,
        revenue_cents: 12_900,
        purchases: 5,
      },
    },
    series,
  };
};

const createCreatorProfile = (): CreatorProfileData => ({
  handle: "sunday-dispatch",
  name: "The Sunday Dispatch",
  profile: {
    displayName: "The Sunday Dispatch",
    bio: "Practical systems and field notes for building a durable creative business.",
    avatarUrl: "",
    links: [
      {
        id: "demo-profile-link-1",
        title: "Read the creator growth guide",
        url: "https://example.test/creator-growth",
        isEnabled: true,
      },
    ],
    navigation: {
      showProducts: true,
      showPosts: true,
      showLinks: true,
      showRecommendations: true,
    },
    design: {
      accentColor: "#087AC1",
      backgroundColor: "#F7F6F2",
      textColor: "#171717",
      buttonTextColor: "#FFFFFF",
      headingFont: "Inter",
      headingWeight: "Bold",
      headingLineHeight: 1.1,
      bodyFont: "Open Sans",
      bodyWeight: "Normal",
      bodyLineHeight: 1.5,
      customCss: "",
    },
    posts: {
      enabled: true,
      featuredPost: "newest",
      visibility: "anyone",
    },
    products: {
      enabled: true,
      products: [
        {
          id: "demo-profile-product-1",
          name: "Creator Systems Workbook",
          price: 2900,
          isEnabled: true,
        },
      ],
    },
    recommendations: {
      enabled: true,
      creators: [],
    },
    signup: {
      sendConfirmationEmail: true,
      redirectType: "url",
      redirectUrl: "https://example.test/welcome",
      autoConfirm: false,
    },
  },
});

const createCreatorProfileReport = (): CreatorProfileReport => ({
  range: {
    start: "2026-06-04",
    end: "2026-07-03",
    days: 30,
  },
  totals: {
    views: 1_284,
    subscribers: 96,
  },
  conversion_rate: 0.0748,
});

const createWorkspaceSettings = (): WorkspaceSettings => ({
  domain: {
    customDomain: "sundaydispatch.example.test",
    verified: true,
  },
  seo: {
    title: "The Sunday Dispatch",
    description:
      "Practical systems and field notes for building a durable creative business.",
  },
  analytics: {
    googleAnalyticsId: "",
    facebookPixelId: "",
  },
});

const createTemplateDocument = (
  name: string,
  description = "A focused starting point for the Sunday Dispatch demo workspace.",
  captureTemplate = false,
): Record<string, unknown> => ({
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: name }],
    },
    ...(captureTemplate
      ? [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Hero section" }],
          },
        ]
      : []),
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: description,
        },
      ],
    },
    ...(captureTemplate
      ? [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Signup form" }],
          },
        ]
      : []),
  ],
});

const createTemplates = (): Template[] =>
  [
    [
      "demo-form-inline",
      "form",
      "Inline",
      "Clean inline signup",
      "Get the next issue right in your inbox.",
    ],
    [
      "demo-form-modal",
      "form",
      "Modal",
      "Focused modal signup",
      "Join the list before you go.",
    ],
    [
      "demo-form-slide",
      "form",
      "Slide in",
      "Reader welcome slide-in",
      "Get our best field notes to start.",
    ],
    [
      "demo-form-sticky",
      "form",
      "Sticky bar",
      "Newsletter sticky bar",
      "A short Sunday note for independent creators.",
    ],
    [
      "demo-page-newsletter",
      "landing_page",
      "Newsletter",
      "Sunday newsletter home",
      "Practical systems and field notes for a durable creative business.",
    ],
    [
      "demo-page-guide",
      "landing_page",
      "Lead magnet",
      "Creator systems guide",
      "Build a publishing rhythm you can sustain.",
    ],
    [
      "demo-page-course",
      "landing_page",
      "Course",
      "Five-day creator course",
      "One short lesson a day to build your first audience.",
    ],
    [
      "demo-email-weekly",
      "email",
      "Newsletter",
      "Weekly field notes",
      "Three ideas from this week in the studio.",
    ],
    [
      "demo-email-launch",
      "email",
      "Launch",
      "Product launch story",
      "Here’s what I made and why I made it.",
    ],
    [
      "demo-email-welcome",
      "email",
      "Welcome",
      "New reader welcome",
      "Thanks for joining The Sunday Dispatch.",
    ],
  ].map(([id, type, category, name, description]) => ({
    id,
    workspace_id: "demo-workspace",
    type,
    category,
    name,
    thumbnail_url: null,
    document: createTemplateDocument(name, description, type !== "email"),
    created_at: "2026-06-01T12:00:00.000Z",
  }));

export const normalizeSeededTemplatePreviews = (
  state: DemoState,
): DemoState => {
  const legacyPoster = "/onboarding/video-preview.png";
  if (
    !state.templates?.some(
      (template) => template.thumbnail_url === legacyPoster,
    )
  ) {
    return state;
  }
  const fixtures = new Map(
    createTemplates().map((template) => [template.id, template]),
  );
  return {
    ...state,
    templates: state.templates.map((template) => {
      const fixture = fixtures.get(template.id);
      if (!fixture || template.thumbnail_url !== legacyPoster) return template;

      const usesLegacyDocument =
        JSON.stringify(template.document) ===
        JSON.stringify(createTemplateDocument(fixture.name));
      return {
        ...template,
        thumbnail_url: fixture.thumbnail_url,
        document: usesLegacyDocument ? fixture.document : template.document,
      };
    }),
  };
};

const createSequences = (): Sequence[] => [
  {
    id: "demo-sequence-welcome",
    workspace_id: "demo-workspace",
    name: "New reader welcome",
    status: "active",
    created_at: "2026-06-18T10:00:00.000Z",
    steps: [
      {
        id: "demo-sequence-step-1",
        position: 1,
        delay_days: 0,
        subject: "Welcome to The Sunday Dispatch",
        document: createTemplateDocument("Welcome to The Sunday Dispatch"),
      },
      {
        id: "demo-sequence-step-2",
        position: 2,
        delay_days: 3,
        subject: "Three systems worth stealing",
        document: createTemplateDocument("Three systems worth stealing"),
      },
    ],
  },
];

const createIntegrations = (): Integration[] => [
  {
    id: "demo-integration-stripe",
    workspace_id: "demo-workspace",
    provider: "stripe",
    status: "connected",
    meta: { simulated: true, external_requests: false },
    connected_at: "2026-07-01T10:00:00.000Z",
  },
];

const createWebhookEndpoints = (): WebhookEndpoint[] => [
  {
    id: "demo-webhook-1",
    workspace_id: "demo-workspace",
    url: "https://example.test/webhooks/kit-demo",
    events: ["subscriber.created", "purchase.created"],
    status: "active",
    secret_preview: "demo…only",
    created_at: "2026-07-01T10:30:00.000Z",
  },
];

const createTags = (): Tag[] => [
  {
    id: "demo-tag-newsletter",
    workspace_id: "demo-workspace",
    name: "Newsletter",
    color: "blue",
    subscriber_count: 2_152,
    created_at: "2026-05-20T10:00:00.000Z",
  },
  {
    id: "demo-tag-launch",
    workspace_id: "demo-workspace",
    name: "Launch 2026",
    color: "purple",
    subscriber_count: 541,
    created_at: "2026-06-12T10:00:00.000Z",
  },
  {
    id: "demo-tag-webinar",
    workspace_id: "demo-workspace",
    name: "Webinar",
    color: "green",
    subscriber_count: 287,
    created_at: "2026-06-20T10:00:00.000Z",
  },
];

const createSegments = (): Segment[] => [
  {
    id: "demo-segment-engaged",
    workspace_id: "demo-workspace",
    name: "Engaged readers",
    estimated_count: 1_234,
    rules: {
      op: "and",
      children: [{ field: "open_count", op: "greater_than", value: 3 }],
    },
    created_at: "2026-06-15T10:00:00.000Z",
    updated_at: "2026-07-02T10:00:00.000Z",
  },
  {
    id: "demo-segment-course",
    workspace_id: "demo-workspace",
    name: "Course interest",
    estimated_count: 876,
    rules: {
      op: "and",
      children: [{ field: "signup_source", op: "contains", value: "course" }],
    },
    created_at: "2026-06-22T10:00:00.000Z",
    updated_at: "2026-07-01T10:00:00.000Z",
  },
];

const createNotifications = (): Notification[] => [
  {
    id: "demo-notification-1",
    workspace_id: "demo-workspace",
    user_id: "demo-user",
    kind: "experiment",
    title: "Activation experiment is ready",
    body: "The creator checklist treatment has enough seeded activity for an illustrative readout.",
    read_at: null,
    created_at: "2026-07-03T11:45:00.000Z",
  },
];

const createForms = (): Form[] => [
  {
    id: "demo-form-activation",
    workspace_id: "demo-workspace",
    name: "Creator growth checklist",
    status: "published",
    display_mode: "inline",
    settings: {},
    public_url: "https://example.test/forms/creator-growth-checklist",
    published_at: "2026-07-02T09:00:00.000Z",
    created_at: "2026-06-01T09:00:00.000Z",
    updated_at: "2026-07-02T09:00:00.000Z",
    document: createTemplateDocument("Creator growth checklist"),
  },
  {
    id: "demo-form-course",
    workspace_id: "demo-workspace",
    name: "Five-day creator course",
    status: "published",
    display_mode: "modal",
    settings: {},
    public_url: "https://example.test/forms/five-day-course",
    published_at: "2026-06-28T12:00:00.000Z",
    created_at: "2026-06-15T12:00:00.000Z",
    updated_at: "2026-06-28T12:00:00.000Z",
    document: createTemplateDocument("Five-day creator course"),
  },
];

const createLandingPages = (): LandingPage[] => [
  {
    id: "demo-page-newsletter",
    workspace_id: "demo-workspace",
    name: "The Sunday Dispatch",
    status: "published",
    slug: "sunday-dispatch",
    settings: {},
    public_url: "https://example.test/sunday-dispatch",
    published_at: "2026-07-01T15:30:00.000Z",
    created_at: "2026-05-20T15:30:00.000Z",
    updated_at: "2026-07-01T15:30:00.000Z",
    document: createTemplateDocument("The Sunday Dispatch"),
    thank_you_document: createTemplateDocument("You are in"),
  },
  {
    id: "demo-page-workbook",
    workspace_id: "demo-workspace",
    name: "Creator Systems Workbook",
    status: "draft",
    slug: "creator-systems-workbook",
    settings: {},
    public_url: null,
    published_at: null,
    created_at: "2026-06-30T11:00:00.000Z",
    updated_at: "2026-07-03T10:00:00.000Z",
    document: createTemplateDocument("Creator Systems Workbook"),
    thank_you_document: createTemplateDocument("Your workbook is ready"),
  },
];

const createGrowthContent = (): GrowContentReport => {
  const series = Array.from({ length: 30 }, (_, index) => ({
    day: new Date(Date.UTC(2026, 5, 4 + index)).toISOString(),
    subscribers: 10 + ((index * 7) % 17),
    visitors: 132 + ((index * 19) % 94),
  }));
  return {
    range: {
      start: series[0].day,
      end: series[series.length - 1].day,
      days: series.length,
    },
    totals: {
      today: 18,
      last_7_days: 146,
      last_30_days: 538,
      total: 864,
    },
    series,
    items: [
      {
        id: "demo-form-activation",
        type: "form",
        name: "Creator growth checklist",
        status: "published",
        display_mode: "inline",
        updated_at: "2026-07-02T09:00:00.000Z",
        subscribers: 72,
        visitors: 612,
        conversion_rate: 11.8,
      },
      {
        id: "demo-page-newsletter",
        type: "landing_page",
        name: "The Sunday Dispatch",
        status: "published",
        updated_at: "2026-07-01T15:30:00.000Z",
        subscribers: 46,
        visitors: 384,
        conversion_rate: 12,
      },
      {
        id: "demo-form-course",
        type: "form",
        name: "Five-day creator course",
        status: "published",
        display_mode: "modal",
        updated_at: "2026-06-28T12:00:00.000Z",
        subscribers: 28,
        visitors: 219,
        conversion_rate: 12.8,
      },
      {
        id: "demo-page-workbook",
        type: "landing_page",
        name: "Creator Systems Workbook",
        status: "draft",
        updated_at: "2026-07-03T10:00:00.000Z",
        subscribers: 0,
        visitors: 0,
        conversion_rate: 0,
      },
    ],
  };
};

const createRecommendations = (): Recommendation[] => [
  {
    id: "demo-recommendation-1",
    workspace_id: "demo-workspace",
    name: "The Creative Systems Letter",
    url: "https://example.test/creative-systems",
    status: "active",
    created_at: "2026-06-18T10:00:00.000Z",
    metrics: { views: 284, subscribers: 31, conversion_rate: 10.9 },
  },
  {
    id: "demo-recommendation-2",
    workspace_id: "demo-workspace",
    name: "Independent Operator Notes",
    url: "https://example.test/operator-notes",
    status: "active",
    created_at: "2026-06-24T10:00:00.000Z",
    metrics: { views: 196, subscribers: 18, conversion_rate: 9.2 },
  },
];

const createRecommendationStats = (): RecommendationAnalyticsSummary => ({
  range: { start: "2026-06-04", end: "2026-07-03", days: 30 },
  totals: { recommending_me: 14, views: 480, subscribers: 49 },
  conversion_rate: 0.1021,
});

export const createDemoSeed = (): DemoState => {
  const subscribers = createSeedSubscribers();
  const subscriberAnalytics = createSubscriberAnalytics();

  return {
    schemaVersion: DEMO_SCHEMA_VERSION,
    scenario: "growing_creator",
    createdAt: FIXED_NOW,
    updatedAt: FIXED_NOW,
    activationExperiment: {
      experiment: {
        id: "10000000-0000-5000-8000-000000000001",
        key: "activation-checklist-v1",
        name: "Activation checklist",
        hypothesis:
          "A guided checklist increases first capture publication within 24 hours.",
        status: "running",
        unit_type: "workspace",
        allocation_version: 1,
        minimum_sample_size: 20,
        feature_flag_key: "activation-checklist-v1-enabled",
        metric_contract_key: "activation.capture_published_24h",
        eligibility_event_name: "workspace_created",
        conversion_event_name: "capture_published",
        attribution_window_hours: 24,
        starts_at: "2026-07-03T11:55:00.000Z",
        ends_at: null,
        variants: [
          {
            id: "20000000-0000-5000-8000-000000000001",
            key: "control",
            name: "Current dashboard",
            control: true,
            allocation_weight: 5000,
            configuration: {},
          },
          {
            id: "20000000-0000-5000-8000-000000000002",
            key: "treatment",
            name: "Guided activation checklist",
            control: false,
            allocation_weight: 5000,
            configuration: { component: "activation_checklist" },
          },
        ],
      },
      eligible: true,
      active: true,
      reason: null,
      should_render_treatment: true,
      assignment: {
        id: "30000000-0000-5000-8000-000000000001",
        unit_type: "workspace",
        unit_id: "40000000-0000-5000-8000-000000000001",
        allocation_version: 1,
        eligible_at: "2026-07-03T11:56:00.000Z",
        assigned_at: "2026-07-03T11:57:00.000Z",
        exposed_at: null,
        variant: {
          id: "20000000-0000-5000-8000-000000000002",
          key: "treatment",
          name: "Guided activation checklist",
          control: false,
          allocation_weight: 5000,
          configuration: { component: "activation_checklist" },
        },
      },
    },
    activationReadout: {
      id: "50000000-0000-5000-8000-000000000001",
      experiment_key: "activation-checklist-v1",
      status: "insufficient_evidence",
      window_start: "2026-07-03T11:55:00.000Z",
      window_end: FIXED_NOW,
      generated_at: FIXED_NOW,
      results: {
        metric_contract_key: "activation.capture_published_24h",
        attribution_window_hours: 24,
        variants: [
          {
            id: "20000000-0000-5000-8000-000000000001",
            key: "control",
            control: true,
            assignment_count: 8,
            exposure_count: 6,
            conversion_count: 2,
            conversion_rate: 0.3333,
          },
          {
            id: "20000000-0000-5000-8000-000000000002",
            key: "treatment",
            control: false,
            assignment_count: 9,
            exposure_count: 7,
            conversion_count: 3,
            conversion_rate: 0.4286,
          },
        ],
        treatment_lift: 28.59,
      },
      limitations: [
        "Minimum exposure threshold has not been met for every variant.",
        "Results are simulated and descriptive; no statistical significance test is applied.",
      ],
    },
    subscribers,
    subscriberAnalytics,
    creatorProfile: createCreatorProfile(),
    creatorProfileReport: createCreatorProfileReport(),
    workspaceSettings: createWorkspaceSettings(),
    growthContent: createGrowthContent(),
    templates: createTemplates(),
    forms: createForms(),
    landingPages: createLandingPages(),
    recommendations: createRecommendations(),
    recommendationStats: createRecommendationStats(),
    broadcasts: DEMO_BROADCASTS.map((broadcast) => ({ ...broadcast })),
    sequences: createSequences(),
    integrations: createIntegrations(),
    webhookEndpoints: createWebhookEndpoints(),
    tags: createTags(),
    segments: createSegments(),
    notifications: createNotifications(),
    dashboard: {
      workspace: {
        id: "demo-workspace",
        name: "The Sunday Dispatch",
        handle: "sunday-dispatch",
        profile_name: "Alex Morgan",
      },
      revenue: {
        today_cents: 12900,
        last_7_days_cents: 68400,
        prev_7_days_cents: 51200,
        last_30_days_cents: 248600,
        prev_30_days_cents: 191400,
        total_cents: 824900,
        currency: "USD",
      },
      subscribers: {
        today: 18,
        last_7_days: 146,
        prev_7_days: 112,
        last_30_days: 538,
        prev_30_days: 421,
        total: 4286,
      },
      top_content: [
        {
          id: "demo-form-activation",
          type: "form",
          name: "Creator growth checklist",
          status: "published",
          updated_at: "2026-07-02T09:00:00.000Z",
          subscribers: 72,
          growth_pct: 24.1,
        },
        {
          id: "demo-page-newsletter",
          type: "landing_page",
          name: "The Sunday Dispatch",
          status: "published",
          updated_at: "2026-07-01T15:30:00.000Z",
          subscribers: 46,
          growth_pct: 12.5,
        },
        {
          id: "demo-form-course",
          type: "form",
          name: "Five-day creator course",
          status: "published",
          updated_at: "2026-06-28T12:00:00.000Z",
          subscribers: 28,
          growth_pct: -3.4,
        },
      ],
      recent_subscribers: subscribers.slice(0, 4),
      broadcasts: [
        {
          id: "demo-broadcast-1",
          subject: "The small systems that compound",
          sent_at: "2026-07-02T16:00:00.000Z",
          status: "sent",
          recipients: 4210,
          sent_count: 4204,
          open_rate: 0.487,
          click_rate: 0.083,
          click_to_open_rate: 0.17,
        },
        {
          id: "demo-broadcast-2",
          subject: "What 100 creator interviews taught us",
          sent_at: "2026-06-25T16:00:00.000Z",
          status: "sent",
          recipients: 4064,
          sent_count: 4058,
          open_rate: 0.451,
          click_rate: 0.071,
          click_to_open_rate: 0.157,
        },
        {
          id: "demo-broadcast-3",
          subject: "A practical guide to your first 1,000 readers",
          sent_at: "2026-06-18T16:00:00.000Z",
          status: "sent",
          recipients: 3921,
          sent_count: 3914,
          open_rate: 0.436,
          click_rate: 0.064,
          click_to_open_rate: 0.147,
        },
      ],
      email_performance: {
        average_open_rate: 0.458,
        average_click_rate: 0.073,
        total_sent: 12176,
        period_days: 90,
      },
      engagement_scores: {
        "1": 286,
        "2": 514,
        "3": 1088,
        "4": 1394,
        "5": 1004,
      },
    },
  };
};
