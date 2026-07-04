export type EditorBlock = {
  id: string;
  label: string;
  category: "Layout" | "Content" | "Media" | "Form";
  panel: "global" | "image" | "gallery" | "form" | "features";
  description: string;
};

export const editorBlocks: EditorBlock[] = [
  {
    id: "hero",
    label: "Hero section",
    category: "Layout",
    panel: "global",
    description: "Headline, subhead, and primary CTA.",
  },
  {
    id: "features",
    label: "Features grid",
    category: "Content",
    panel: "features",
    description: "Grid of icons with text.",
  },
  {
    id: "text",
    label: "Text block",
    category: "Content",
    panel: "global",
    description: "Paragraphs, headings, and lists.",
  },
  {
    id: "image",
    label: "Image block",
    category: "Media",
    panel: "image",
    description: "Single image with caption.",
  },
  {
    id: "gallery",
    label: "Image grid",
    category: "Media",
    panel: "gallery",
    description: "Multi-image gallery section.",
  },
  {
    id: "form",
    label: "Signup form",
    category: "Form",
    panel: "form",
    description: "Capture email and name.",
  },
  {
    id: "testimonials",
    label: "Testimonials",
    category: "Content",
    panel: "global",
    description: "Social proof and reviews.",
  },
  {
    id: "social",
    label: "Social icons",
    category: "Content",
    panel: "global",
    description: "Links to social profiles.",
  },
  {
    id: "links",
    label: "Link list",
    category: "Content",
    panel: "global",
    description: "A list of helpful links.",
  },
  {
    id: "newsletter",
    label: "Newsletter feed",
    category: "Content",
    panel: "global",
    description: "Recent issues or posts.",
  },
  {
    id: "instagram",
    label: "Instagram grid",
    category: "Media",
    panel: "gallery",
    description: "Image grid for social posts.",
  },
];

export const canvasBlockIds = [
  "hero",
  "text",
  "features",
  "image",
  "gallery",
  "testimonials",
  "form",
];
