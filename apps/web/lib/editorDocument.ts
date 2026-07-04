import { editorBlocks } from "@/components/editor/blocks";
import type { BlockContent } from "@/lib/draftStore";

type TiptapText = {
  type: "text";
  text: string;
};

type TiptapHeading = {
  type: "heading";
  attrs: { level: number };
  content: TiptapText[];
};

type TiptapParagraph = {
  type: "paragraph";
  content: TiptapText[];
};

type TiptapImage = {
  type: "image";
  attrs: { src: string; alt?: string };
};

type TiptapListItem = {
  type: "listItem";
  content: TiptapParagraph[];
};

type TiptapBulletList = {
  type: "bulletList";
  content: TiptapListItem[];
};

type TiptapNode =
  TiptapHeading | TiptapParagraph | TiptapBulletList | TiptapImage;

export type TiptapDoc = {
  type: "doc";
  content: TiptapNode[];
};

type TiptapDocumentInput = TiptapDoc | Record<string, unknown> | null;

const getDocumentContent = (document?: TiptapDocumentInput): TiptapNode[] => {
  if (!document || !Array.isArray(document.content)) {
    return [];
  }

  return document.content as TiptapNode[];
};

type DocumentContext = {
  title?: string;
  seoTitle?: string;
  displayMode?: string;
  seoDescription?: string;
  bodyText?: string;
  successMessage?: string;
  ctaLabel?: string;
  blockContent?: BlockContent;
};

const blockLabelById = new Map(
  editorBlocks.map((block) => [block.id, block.label]),
);
const blockIdByLabel = new Map(
  editorBlocks.map((block) => [block.label.toLowerCase(), block.id]),
);

const buildHeading = (level: number, text: string): TiptapHeading => ({
  type: "heading",
  attrs: { level },
  content: [{ type: "text", text }],
});

const buildParagraph = (text: string): TiptapParagraph => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});

const buildImage = (src: string, alt = ""): TiptapImage => ({
  type: "image",
  attrs: { src, alt },
});

const buildBulletList = (items: string[]): TiptapBulletList => ({
  type: "bulletList",
  content: items.map((item) => ({
    type: "listItem",
    content: [buildParagraph(item)],
  })),
});

const buildBlockContent = (
  blockId: string,
  label: string,
  context: DocumentContext,
): TiptapNode[] => {
  const content = context.blockContent;
  switch (blockId) {
    case "hero": {
      const headline =
        content?.hero?.headline || context.seoTitle || context.title || "";
      const subhead =
        content?.hero?.subhead ||
        context.seoDescription ||
        context.bodyText ||
        "";
      const nodes: TiptapNode[] = [buildHeading(2, label)];
      if (headline) nodes.push(buildParagraph(headline));
      if (subhead) nodes.push(buildParagraph(subhead));
      return nodes;
    }
    case "features": {
      const items = content?.features?.items ?? [];
      const nodes: TiptapNode[] = [buildHeading(2, label)];
      if (items.length) {
        nodes.push(buildBulletList(items.map((item) => item.title)));
        items.forEach((item) => {
          if (item.text) nodes.push(buildParagraph(item.text));
        });
      }
      return nodes;
    }
    case "text":
      return [
        buildHeading(2, label),
        ...(() => {
          const body =
            content?.text?.body ||
            context.bodyText ||
            context.successMessage ||
            "";
          return body ? [buildParagraph(body)] : [];
        })(),
      ];
    case "image": {
      const imageUrl = content?.image?.url;
      const nodes: TiptapNode[] = [buildHeading(2, label)];
      if (imageUrl) {
        nodes.push(buildImage(imageUrl, content?.image?.alt || ""));
      }
      return nodes;
    }
    case "gallery": {
      const images = content?.gallery?.images ?? [];
      const nodes: TiptapNode[] = [buildHeading(2, label)];
      images.forEach((image) => {
        nodes.push(buildImage(image.url, image.alt || ""));
      });
      return nodes;
    }
    case "form": {
      const cta = content?.form?.ctaLabel || context.ctaLabel || "Submit";
      return [
        buildHeading(2, label),
        buildParagraph(`Primary CTA: "${cta}". Capture name and email.`),
        buildParagraph("Keep the form short and focused."),
      ];
    }
    case "testimonials": {
      const items = content?.testimonials?.items ?? [];
      const nodes: TiptapNode[] = [buildHeading(2, label)];
      items.forEach((item) => {
        nodes.push(buildParagraph(`"${item.quote}" - ${item.name}`));
      });
      return nodes;
    }
    case "social": {
      const items = content?.social?.platforms ?? [];
      const heading = content?.social?.heading;
      const nodes: TiptapNode[] = [buildHeading(2, heading || label)];
      items.forEach((item) => {
        nodes.push(buildParagraph(`${item.label}: ${item.url}`));
      });
      return nodes;
    }
    case "links": {
      const items = content?.links?.items ?? [];
      const heading = content?.links?.heading;
      const nodes: TiptapNode[] = [buildHeading(2, heading || label)];
      items.forEach((item) => {
        nodes.push(buildParagraph(`${item.label}: ${item.url}`));
      });
      return nodes;
    }
    case "newsletter": {
      const items = content?.newsletter?.items ?? [];
      const heading = content?.newsletter?.heading;
      const nodes: TiptapNode[] = [buildHeading(2, heading || label)];
      items.forEach((item) => {
        const line = item.date ? `${item.date} — ${item.title}` : item.title;
        nodes.push(buildParagraph(line));
        if (item.excerpt) nodes.push(buildParagraph(item.excerpt));
      });
      return nodes;
    }
    case "instagram": {
      const items = content?.instagram?.images ?? [];
      const heading = content?.instagram?.heading;
      const nodes: TiptapNode[] = [buildHeading(2, heading || label)];
      items.forEach((item) => {
        nodes.push(buildImage(item.url, item.alt || ""));
      });
      return nodes;
    }
    default:
      return [buildHeading(2, label)];
  }
};

export const buildEditorDocument = (
  blockIds: string[],
  context: DocumentContext = {},
): TiptapDoc => {
  const content: TiptapNode[] = [];
  if (context.title) {
    content.push(buildHeading(1, context.title));
  }

  const seen = new Set<string>();
  for (const blockId of blockIds) {
    if (!blockId || seen.has(blockId)) {
      continue;
    }
    seen.add(blockId);
    const label = blockLabelById.get(blockId) ?? blockId;
    content.push(...buildBlockContent(blockId, label, context));
  }

  return { type: "doc", content };
};

export const extractBlockIdsFromDocument = (
  document?: TiptapDocumentInput,
): string[] => {
  const content = getDocumentContent(document);

  const ids: string[] = [];
  for (const node of content) {
    if (node.type !== "heading" || node.attrs?.level !== 2) {
      continue;
    }
    const text = node.content
      ?.map((entry) => entry.text)
      .join("")
      .trim();
    if (!text) {
      continue;
    }
    const id = blockIdByLabel.get(text.toLowerCase());
    if (id) {
      ids.push(id);
    }
  }

  return Array.from(new Set(ids));
};

type SectionSnapshot = {
  paragraphs: string[];
  bullets: string[];
  images: Array<{ url: string; alt?: string }>;
};

const getParagraphText = (node: TiptapParagraph) =>
  node.content
    ?.map((entry) => entry.text)
    .join("")
    .trim() || "";

const getHeadingText = (node: TiptapHeading) =>
  node.content
    ?.map((entry) => entry.text)
    .join("")
    .trim() || "";

const ensureSection = (
  sections: Record<string, SectionSnapshot>,
  key: string,
) => {
  if (!sections[key]) {
    sections[key] = { paragraphs: [], bullets: [], images: [] };
  }
  return sections[key];
};

export const deriveBlockContentFromDocument = (
  document?: TiptapDocumentInput,
  options: { templateName?: string; fallback?: BlockContent } = {},
): BlockContent => {
  const fallback = options.fallback ?? {};
  const base: BlockContent = JSON.parse(JSON.stringify(fallback));
  const content = getDocumentContent(document);
  if (!content.length) {
    return base;
  }

  const sections: Record<string, SectionSnapshot> = {};
  let currentBlock: string | null = null;
  let title = options.templateName || "";

  for (const node of content) {
    if (node.type === "heading") {
      if (node.attrs?.level === 1) {
        const text = getHeadingText(node);
        if (text) {
          title = text;
        }
        currentBlock = null;
        continue;
      }
      if (node.attrs?.level === 2) {
        const text = getHeadingText(node);
        const blockId = blockIdByLabel.get(text.toLowerCase());
        currentBlock = blockId || null;
        if (currentBlock) {
          ensureSection(sections, currentBlock);
        }
        continue;
      }
    }

    if (!currentBlock) {
      continue;
    }

    const section = ensureSection(sections, currentBlock);
    if (node.type === "paragraph") {
      const text = getParagraphText(node);
      if (text) {
        section.paragraphs.push(text);
      }
    }

    if (node.type === "bulletList") {
      node.content?.forEach((item) => {
        const paragraph = item.content?.[0];
        if (!paragraph) return;
        const text = getParagraphText(paragraph);
        if (text) {
          section.bullets.push(text);
        }
      });
    }

    if (node.type === "image") {
      if (node.attrs?.src) {
        section.images.push({ url: node.attrs.src, alt: node.attrs.alt });
      }
    }
  }

  if (sections.hero) {
    const hero = { ...(base.hero ?? {}) };
    if (!hero.headline) {
      hero.headline = title || hero.headline || "";
    }
    if (sections.hero.paragraphs.length) {
      hero.subhead = sections.hero.paragraphs.join(" ");
    }
    base.hero = hero;
  }

  if (sections.text?.paragraphs.length) {
    base.text = {
      ...(base.text ?? {}),
      body: sections.text.paragraphs.join(" "),
    };
  }

  if (sections.features) {
    const items = sections.features.bullets.length
      ? sections.features.bullets.map((text) => ({ title: text, text: "" }))
      : sections.features.paragraphs.map((text) => ({ title: text, text: "" }));
    if (items.length) {
      base.features = { items };
    }
  }

  if (sections.image?.images.length) {
    base.image = {
      url: sections.image.images[0].url,
      alt: sections.image.images[0].alt,
    };
  }

  if (sections.gallery?.images.length) {
    base.gallery = {
      ...(base.gallery ?? {}),
      images: sections.gallery.images.map((image) => ({
        url: image.url,
        alt: image.alt,
      })),
    };
  }

  if (sections.testimonials?.paragraphs.length) {
    base.testimonials = {
      items: sections.testimonials.paragraphs.slice(0, 3).map((quote) => ({
        quote,
        name: "Creator",
      })),
    };
  }

  return base;
};
