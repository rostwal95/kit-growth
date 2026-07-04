import { FONT_FAMILIES } from "@/lib/fonts";
export type DraftType = "landing" | "form" | "broadcast";

export type IncentiveSettings = {
  enabled: boolean;
  subject: string;
  body: string;
  button: {
    text: string;
    url: string;
    backgroundColor: string;
    textColor: string;
    size: "small" | "medium" | "large";
    radius: "none" | "small" | "large" | "full";
    width: "auto" | "full";
  };
  fromAddress: string;
  redirectUrl?: string;
  redirectType: "url" | "download";
  downloadFile?: string;
  autoConfirm: boolean;
};

export type PageSettings = {
  general: {
    successAction: "message" | "redirect_thank_you" | "redirect_external";
    successMessage?: string;
    redirectUrl?: string;
  };
  styles: {
    headingFont: string;
    bodyFont: string;
    backgroundColor: string;
    backgroundAlpha: number;
    backgroundImageUrl?: string;
    backgroundImageSize?: "cover" | "contain" | "auto";
    backgroundImagePosition?: "center" | "top" | "bottom" | "left" | "right";
    cardColor: string;
    customCss: string;
  };
  domain: {
    customDomain: string;
    pagePath: string;
  };
  seo: {
    title: string;
    description: string;
    image?: string;
  };
  advanced: {
    facebookPixelId?: string;
    googleAnalyticsId?: string;
    customHeaderCode?: string;
    returnVisitorBehavior?: "show_form" | "hide_form" | "custom_content";
    returnVisitorMessage?: string;
    sendSubscriberDataToThankYou?: boolean;
    recaptchaEnabled?: boolean;
  };
  incentive: IncentiveSettings;
  editor?: {
    blocks?: string[];
    thankYouBlocks?: string[];
    content?: BlockContent;
    thankYouContent?: BlockContent;
  };
};

export type BlockContent = {
  hero?: {
    headline?: string;
    subhead?: string;
  };
  text?: {
    body?: string;
  };
  features?: {
    items: Array<{
      title: string;
      text: string;
    }>;
  };
  image?: {
    url: string;
    alt?: string;
  };
  gallery?: {
    images: Array<{
      url: string;
      alt?: string;
      caption?: string;
      href?: string;
    }>;
    layout?: "grid" | "gallery";
    columns?: number;
    rounded?: "none" | "small" | "large" | "full";
    crop?: "original" | "square";
  };
  form?: {
    ctaLabel?: string;
    fields?: FormField[];
  };
  testimonials?: {
    items: Array<{
      quote: string;
      name: string;
      role?: string;
    }>;
  };
  social?: {
    heading?: string;
    platforms: Array<{
      label: string;
      url: string;
    }>;
  };
  links?: {
    heading?: string;
    items: Array<{
      label: string;
      url: string;
    }>;
  };
  newsletter?: {
    heading?: string;
    items: Array<{
      title: string;
      excerpt?: string;
      date?: string;
      url?: string;
    }>;
  };
  instagram?: {
    heading?: string;
    images: Array<{
      url: string;
      alt?: string;
      href?: string;
    }>;
  };
};

export type FormField = {
  id: string;
  label: string;
  type: "first_name" | "last_name" | "email" | "custom" | "tags";
  required?: boolean;
  placeholder?: string;
  key?: string;
  tagIds?: string[];
  tagOptions?: Array<{ id: string; name: string }>;
  selection?: "single" | "multi";
};

export type Draft = {
  id: string;
  type: DraftType;
  templateId?: string;
  name: string;
  blocks: string[];
  settings: PageSettings;
  createdAt: string;
  updatedAt: string;
};

type DraftInput = {
  type?: DraftType;
  templateId?: string;
  name?: string;
};

export const defaultIncentiveSettings: IncentiveSettings = {
  enabled: true,
  subject: "Important: confirm your subscription",
  body: "<p>Thanks for signing up. Click the link below to confirm your subscription and you'll be on your way.</p><p>It's good to have you!</p>",
  button: {
    text: "Confirm your subscription",
    url: "{{ confirm_url }}",
    backgroundColor: "#1677BE",
    textColor: "#FFFFFF",
    size: "medium",
    radius: "small",
    width: "auto",
  },
  fromAddress: "Kit <hello@kit.com>",
  redirectType: "url",
  redirectUrl: "https://app.kit.com/confirm-subscription",
  autoConfirm: false,
};

export const defaultSettings: PageSettings = {
  general: {
    successAction: "message",
    successMessage:
      "Success! Now check your email to confirm your subscription.",
  },
  styles: {
    headingFont: FONT_FAMILIES.playfair,
    bodyFont: FONT_FAMILIES.inter,
    backgroundColor: "#ffffff",
    backgroundAlpha: 1,
    backgroundImageUrl: "",
    backgroundImageSize: "cover",
    backgroundImagePosition: "center",
    cardColor: "#ffffff",
    customCss: "",
  },
  domain: {
    customDomain: "ck.page",
    pagePath: "",
  },
  seo: {
    title: "",
    description: "",
  },
  advanced: {
    returnVisitorBehavior: "show_form",
    sendSubscriberDataToThankYou: false,
    recaptchaEnabled: false,
  },
  incentive: defaultIncentiveSettings,
};

export const mergePageSettings = (
  settings?: Partial<PageSettings> | null,
): PageSettings => ({
  ...defaultSettings,
  ...settings,
  general: { ...defaultSettings.general, ...(settings?.general ?? {}) },
  styles: { ...defaultSettings.styles, ...(settings?.styles ?? {}) },
  domain: { ...defaultSettings.domain, ...(settings?.domain ?? {}) },
  seo: { ...defaultSettings.seo, ...(settings?.seo ?? {}) },
  advanced: { ...defaultSettings.advanced, ...(settings?.advanced ?? {}) },
  incentive: { ...defaultSettings.incentive, ...(settings?.incentive ?? {}) },
  editor: settings?.editor
    ? {
        ...settings.editor,
        content: settings.editor.content,
        thankYouContent: settings.editor.thankYouContent,
      }
    : undefined,
});

const defaultBlocks: Record<DraftType, string[]> = {
  landing: [
    "hero",
    "text",
    "features",
    "image",
    "gallery",
    "testimonials",
    "form",
  ],
  form: ["hero", "text", "form"],
  broadcast: ["text"],
};

const store =
  (globalThis as { __kitDraftStore?: Map<string, Draft> }).__kitDraftStore ??
  new Map<string, Draft>();

if (!(globalThis as { __kitDraftStore?: Map<string, Draft> }).__kitDraftStore) {
  (globalThis as { __kitDraftStore?: Map<string, Draft> }).__kitDraftStore =
    store;
}

const normalizeDraftType = (value?: string): DraftType => {
  if (value === "form") {
    return "form";
  }
  if (value === "broadcast") {
    return "broadcast";
  }
  return "landing";
};

export const createDraft = (input: DraftInput): Draft => {
  const type = normalizeDraftType(input.type);
  const now = new Date().toISOString();
  const name =
    input.name ??
    (type === "form"
      ? "Untitled form"
      : type === "broadcast"
        ? "Untitled broadcast"
        : "Untitled landing page");

  const blocks = defaultBlocks[type];

  const draft: Draft = {
    id: globalThis.crypto.randomUUID(),
    type,
    templateId: input.templateId,
    name,
    blocks: [...blocks],
    settings: defaultSettings,
    createdAt: now,
    updatedAt: now,
  };

  store.set(draft.id, draft);
  return draft;
};

export const getDraft = (id: string): Draft | undefined => store.get(id);

export const updateDraft = (id: string, patch: Partial<Draft>) => {
  const draft = store.get(id);
  if (!draft) {
    return undefined;
  }
  const next = { ...draft, ...patch, updatedAt: new Date().toISOString() };
  store.set(id, next);
  return next;
};

export const upsertDraft = (
  id: string,
  patch: Partial<Draft> & { type?: DraftType },
) => {
  const existing = store.get(id);
  if (existing) {
    return updateDraft(id, patch);
  }

  const type = normalizeDraftType(patch.type);
  const now = new Date().toISOString();
  const name =
    patch.name ??
    (type === "form"
      ? "Untitled form"
      : type === "broadcast"
        ? "Untitled broadcast"
        : "Untitled landing page");
  const blocks = patch.blocks ?? defaultBlocks[type];
  const settings = patch.settings ?? defaultSettings;

  const draft: Draft = {
    id,
    type,
    templateId: patch.templateId,
    name,
    blocks: [...blocks],
    settings,
    createdAt: now,
    updatedAt: now,
  };
  store.set(id, draft);
  return draft;
};

export const coerceDraftType = (value?: string): DraftType =>
  normalizeDraftType(value);
