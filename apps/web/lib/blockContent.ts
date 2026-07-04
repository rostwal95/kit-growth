import type { UnsplashPhoto } from "@/lib/api";
import type { BlockContent } from "@/lib/draftStore";
import { DEFAULT_FORM_FIELDS } from "@/lib/formFields";

const DEFAULT_FEATURES = [
  {
    title: "Clear promise",
    text: "Tell visitors exactly what they will learn each week.",
  },
  {
    title: "Fast setup",
    text: "Build a page in minutes with ready-to-use blocks.",
  },
  {
    title: "Measured results",
    text: "Track views, subscribers, and conversion rate.",
  },
];

const DEFAULT_TESTIMONIALS = [
  {
    quote: "We doubled our list in two weeks with this page.",
    name: "Maya Patel",
    role: "Creator",
  },
  {
    quote: "Setup was simple and the design feels premium.",
    name: "Jordan Kim",
    role: "Founder",
  },
];

const DEFAULT_HERO = {
  headline: "Launch a landing page that converts",
  subhead:
    "Capture new subscribers with a clean layout, strong offer, and focused CTA.",
};

const DEFAULT_TEXT = {
  body: "Share the value your audience gets when they subscribe. Keep the copy simple, direct, and aligned with your offer.",
};

const DEFAULT_FORM = {
  ctaLabel: "Get the guide",
  fields: DEFAULT_FORM_FIELDS.map((field) => ({ ...field })),
};

const DEFAULT_SOCIAL = {
  heading: "Follow along",
  platforms: [
    { label: "YouTube", url: "https://kit.com" },
    { label: "Instagram", url: "https://kit.com" },
    { label: "X", url: "https://kit.com" },
  ],
};

const DEFAULT_LINKS = {
  heading: "Helpful links",
  items: [
    { label: "Start here", url: "https://kit.com" },
    { label: "Creator resources", url: "https://kit.com" },
  ],
};

const DEFAULT_NEWSLETTER = {
  heading: "Recent issues",
  items: [
    {
      title: "Launch week playbook",
      excerpt: "A short checklist for shipping a launch without chaos.",
      date: "2026-01-04",
      url: "https://kit.com",
    },
    {
      title: "Five growth systems",
      excerpt: "The systems we use to keep subscriber growth predictable.",
      date: "2026-01-01",
      url: "https://kit.com",
    },
  ],
};

const DEFAULT_INSTAGRAM = {
  heading: "From the studio",
  images: [
    {
      url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=600&q=80",
    },
    {
      url: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=600&q=80",
    },
    {
      url: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=600&q=80",
    },
  ],
};

const buildImage = (photo?: UnsplashPhoto | null) => {
  if (!photo) {
    return undefined;
  }
  return {
    url: photo.url,
    alt: photo.alt || "",
  };
};

const buildGallery = (photos: UnsplashPhoto[]): BlockContent["gallery"] => {
  if (!photos.length) {
    return undefined;
  }
  return {
    images: photos.map((photo) => ({
      url: photo.url,
      alt: photo.alt || "",
    })),
    layout: "grid",
    columns: 3,
    rounded: "small",
    crop: "square",
  };
};

export const buildSampleBlockContent = (
  photos: UnsplashPhoto[] = [],
): BlockContent => {
  const primary = buildImage(photos[0]);
  const gallery = buildGallery(photos.slice(1, 4));

  return {
    hero: { ...DEFAULT_HERO },
    text: { ...DEFAULT_TEXT },
    form: {
      ctaLabel: DEFAULT_FORM.ctaLabel,
      fields: DEFAULT_FORM.fields?.map((field) => ({ ...field })),
    },
    features: { items: DEFAULT_FEATURES.map((item) => ({ ...item })) },
    testimonials: { items: DEFAULT_TESTIMONIALS.map((item) => ({ ...item })) },
    image: primary,
    gallery: gallery,
    social: {
      ...DEFAULT_SOCIAL,
      platforms: DEFAULT_SOCIAL.platforms.map((item) => ({ ...item })),
    },
    links: {
      ...DEFAULT_LINKS,
      items: DEFAULT_LINKS.items.map((item) => ({ ...item })),
    },
    newsletter: {
      ...DEFAULT_NEWSLETTER,
      items: DEFAULT_NEWSLETTER.items.map((item) => ({ ...item })),
    },
    instagram: {
      ...DEFAULT_INSTAGRAM,
      images: DEFAULT_INSTAGRAM.images.map((item) => ({ ...item })),
    },
  };
};

export const mergeBlockContent = (
  base: BlockContent,
  overrides?: BlockContent | null,
): BlockContent => {
  if (!overrides) {
    return base;
  }

  return {
    hero: { ...base.hero, ...overrides.hero },
    text: { ...base.text, ...overrides.text },
    form: {
      ...base.form,
      ...overrides.form,
      fields: overrides.form?.fields ?? base.form?.fields,
    },
    features: overrides.features ?? base.features,
    testimonials: overrides.testimonials ?? base.testimonials,
    image: overrides.image ?? base.image,
    gallery: overrides.gallery
      ? {
          ...base.gallery,
          ...overrides.gallery,
          images: overrides.gallery.images ?? base.gallery?.images,
        }
      : base.gallery,
    social: overrides.social
      ? {
          ...base.social,
          ...overrides.social,
          platforms: overrides.social.platforms ?? base.social?.platforms,
        }
      : base.social,
    links: overrides.links
      ? {
          ...base.links,
          ...overrides.links,
          items: overrides.links.items ?? base.links?.items,
        }
      : base.links,
    newsletter: overrides.newsletter
      ? {
          ...base.newsletter,
          ...overrides.newsletter,
          items: overrides.newsletter.items ?? base.newsletter?.items,
        }
      : base.newsletter,
    instagram: overrides.instagram
      ? {
          ...base.instagram,
          ...overrides.instagram,
          images: overrides.instagram.images ?? base.instagram?.images,
        }
      : base.instagram,
  };
};

export const isBlockContentEmpty = (content?: BlockContent | null) => {
  if (!content) {
    return true;
  }

  return !(
    content.hero?.headline ||
    content.hero?.subhead ||
    content.text?.body ||
    content.form?.ctaLabel ||
    content.form?.fields?.length ||
    content.features?.items?.length ||
    content.image?.url ||
    content.gallery?.images?.length ||
    content.testimonials?.items?.length ||
    content.social?.platforms?.length ||
    content.links?.items?.length ||
    content.newsletter?.items?.length ||
    content.instagram?.images?.length
  );
};
