"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Plus,
  Trash2,
  Zap,
  Shield,
  Smartphone,
} from "lucide-react";
import type { EditorBlock } from "@/components/editor/blocks";
import type { BlockContent, PageSettings } from "@/lib/draftStore";
import { resolveApiUrl, type Tag } from "@/lib/api";
import { resolveFormFields } from "@/lib/formFields";
import { FONT_FAMILIES } from "@/lib/fonts";

type EditorCanvasProps = {
  blocks: EditorBlock[];
  selectedBlockId?: string | null;
  onSelectBlock: (blockId: string | null) => void;
  onMoveBlock: (blockId: string, direction: "up" | "down") => void;
  onRemoveBlock: (blockId: string) => void;
  availableBlocks: EditorBlock[];
  onInsertBlock: (blockId: string, index: number) => void;
  pulseBlockId?: string | null;
  activeTab?: string;
  blockContent?: BlockContent;
  onUpdateBlockContent?: (
    blockId: keyof BlockContent,
    updates: Record<string, unknown>,
  ) => void;
  pageStyles?: PageSettings["styles"];
  tags?: Tag[];
};

export default function EditorCanvas({
  blocks,
  selectedBlockId,
  onSelectBlock,
  onMoveBlock,
  onRemoveBlock,
  availableBlocks,
  onInsertBlock,
  pulseBlockId,
  activeTab,
  blockContent,
  onUpdateBlockContent,
  pageStyles,
  tags,
}: EditorCanvasProps) {
  const resolvedStyles: PageSettings["styles"] = {
    headingFont: FONT_FAMILIES.playfair,
    bodyFont: FONT_FAMILIES.inter,
    backgroundColor: "#ffffff",
    backgroundAlpha: 1,
    backgroundImageUrl: "",
    backgroundImageSize: "cover",
    backgroundImagePosition: "center",
    cardColor: "#ffffff",
    customCss: "",
    ...(pageStyles ?? {}),
  };

  const hexToRgba = (hex: string, alpha: number) => {
    const normalized = hex.replace("#", "");
    if (normalized.length !== 6) {
      return hex;
    }
    const bigint = Number.parseInt(normalized, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  const pageBackground = hexToRgba(
    resolvedStyles.backgroundColor,
    resolvedStyles.backgroundAlpha,
  );
  const backgroundOverlay = pageBackground;
  const backgroundImageUrl = resolvedStyles.backgroundImageUrl?.trim();
  const resolvedBackgroundUrl = backgroundImageUrl
    ? resolveApiUrl(backgroundImageUrl)
    : "";
  const previewStyle: CSSProperties = {
    backgroundColor: pageBackground,
    fontFamily: resolvedStyles.bodyFont,
  };
  if (backgroundImageUrl) {
    previewStyle.backgroundImage = `linear-gradient(${backgroundOverlay}, ${backgroundOverlay}), url(${resolvedBackgroundUrl})`;
    previewStyle.backgroundSize = resolvedStyles.backgroundImageSize || "cover";
    previewStyle.backgroundPosition =
      resolvedStyles.backgroundImagePosition || "center";
    previewStyle.backgroundRepeat = "no-repeat";
  }
  const headingStyle = { fontFamily: resolvedStyles.headingFont };
  const cardStyle = { backgroundColor: resolvedStyles.cardColor };
  const heroContent = blockContent?.hero ?? {};
  const textContent = blockContent?.text ?? {};
  const featuresContent = blockContent?.features?.items ?? [];
  const imageContent = blockContent?.image;
  const galleryBlock: NonNullable<BlockContent["gallery"]> =
    blockContent?.gallery ?? {
      images: [],
    };
  const galleryContent = galleryBlock.images ?? [];
  const galleryColumns = Math.min(4, Math.max(1, galleryBlock.columns ?? 3));
  const galleryRounded = galleryBlock.rounded ?? "small";
  const galleryCrop = galleryBlock.crop ?? "square";
  const galleryLayout = galleryBlock.layout ?? "grid";
  const formContent = blockContent?.form ?? {};
  const formFields = resolveFormFields(formContent);
  const tagLookup = new Map((tags ?? []).map((tag) => [tag.id, tag.name]));
  const testimonialsContent = blockContent?.testimonials?.items ?? [];
  const socialContent = blockContent?.social ?? {
    heading: "Follow along",
    platforms: [],
  };
  const linksContent = blockContent?.links ?? {
    heading: "Helpful links",
    items: [],
  };
  const newsletterContent = blockContent?.newsletter ?? {
    heading: "Recent issues",
    items: [],
  };
  const instagramContent = blockContent?.instagram ?? {
    heading: "From the studio",
    images: [],
  };
  const headline = heroContent.headline?.trim() || "";
  const subhead = heroContent.subhead?.trim() || "";
  const body = textContent.body?.trim() || "";
  const ctaLabel = formContent.ctaLabel?.trim() || "Submit";
  const featureIcons = [Zap, Shield, Smartphone];
  const updateFeature = (
    index: number,
    updates: { title?: string; text?: string },
  ) => {
    const nextItems = [...featuresContent];
    const current = nextItems[index] ?? { title: "", text: "" };
    nextItems[index] = { ...current, ...updates };
    onUpdateBlockContent?.("features", { items: nextItems });
  };
  const updateTestimonial = (
    index: number,
    updates: { quote?: string; name?: string; role?: string },
  ) => {
    const nextItems = [...testimonialsContent];
    const current = nextItems[index] ?? { quote: "", name: "", role: "" };
    nextItems[index] = { ...current, ...updates };
    onUpdateBlockContent?.("testimonials", { items: nextItems });
  };
  const updateSocial = (
    index: number,
    updates: { label?: string; url?: string },
  ) => {
    const nextItems = [...(socialContent.platforms ?? [])];
    const current = nextItems[index] ?? { label: "", url: "" };
    nextItems[index] = { ...current, ...updates };
    onUpdateBlockContent?.("social", {
      heading: socialContent.heading,
      platforms: nextItems,
    });
  };
  const updateLink = (
    index: number,
    updates: { label?: string; url?: string },
  ) => {
    const nextItems = [...(linksContent.items ?? [])];
    const current = nextItems[index] ?? { label: "", url: "" };
    nextItems[index] = { ...current, ...updates };
    onUpdateBlockContent?.("links", {
      heading: linksContent.heading,
      items: nextItems,
    });
  };
  const updateNewsletter = (
    index: number,
    updates: { title?: string; excerpt?: string; date?: string; url?: string },
  ) => {
    const nextItems = [...(newsletterContent.items ?? [])];
    const current = nextItems[index] ?? {
      title: "",
      excerpt: "",
      date: "",
      url: "",
    };
    nextItems[index] = { ...current, ...updates };
    onUpdateBlockContent?.("newsletter", {
      heading: newsletterContent.heading,
      items: nextItems,
    });
  };
  const updateInstagram = (
    index: number,
    updates: { url?: string; alt?: string; href?: string },
  ) => {
    const nextItems = [...(instagramContent.images ?? [])];
    const current = nextItems[index] ?? { url: "", alt: "", href: "" };
    nextItems[index] = { ...current, ...updates };
    onUpdateBlockContent?.("instagram", {
      heading: instagramContent.heading,
      images: nextItems,
    });
  };
  const updateGalleryItem = (
    index: number,
    updates: { url?: string; alt?: string; href?: string; caption?: string },
  ) => {
    const nextImages = [...galleryContent];
    const current = nextImages[index] ?? { url: "", alt: "" };
    nextImages[index] = { ...current, ...updates };
    onUpdateBlockContent?.("gallery", { images: nextImages });
  };

  const updateImage = (index?: number) => {
    const url = window.prompt("Image URL");
    if (!url) {
      return;
    }
    const alt = window.prompt("Alt text") || "";
    if (typeof index === "number") {
      const href = window.prompt("Link URL (optional)") || "";
      updateGalleryItem(index, { url, alt, href: href || undefined });
      return;
    }
    onUpdateBlockContent?.("image", { url, alt });
  };

  const updateFormField = (index: number, updates: Record<string, unknown>) => {
    const nextFields = [...formFields];
    const current = nextFields[index] ?? { id: "", label: "", type: "custom" };
    nextFields[index] = { ...current, ...updates };
    onUpdateBlockContent?.("form", { fields: nextFields });
  };
  const renderPreview = (blockId: string) => {
    if (blockId === "hero") {
      return (
        <div className="space-y-4 text-center">
          <h1
            className="text-4xl font-bold text-text outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
            style={headingStyle}
            contentEditable
            suppressContentEditableWarning
            onInput={(event) => {
              const value = event.currentTarget.textContent ?? "";
              onUpdateBlockContent?.("hero", { headline: value });
            }}
          >
            {headline || " "}
          </h1>
          <p
            className="text-lg text-text-muted max-w-2xl mx-auto outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
            style={{ fontFamily: resolvedStyles.bodyFont }}
            contentEditable
            suppressContentEditableWarning
            onInput={(event) => {
              const value = event.currentTarget.textContent ?? "";
              onUpdateBlockContent?.("hero", { subhead: value });
            }}
          >
            {subhead || " "}
          </p>
        </div>
      );
    }
    if (blockId === "features") {
      if (featuresContent.length === 0) {
        return (
          <div className="rounded-xl border border-dashed border-border bg-surface-muted p-6 text-center text-sm text-text-muted">
            Add feature highlights to explain the value.
          </div>
        );
      }
      return (
        <div className="grid w-full max-w-4xl gap-8 sm:grid-cols-3 mx-auto">
          {featuresContent.map((item, i) => {
            const Icon = featureIcons[i % featureIcons.length];
            return (
              <div key={i} className="space-y-3 text-center">
                <div
                  className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl text-text"
                  style={cardStyle}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <h3
                  className="font-semibold text-text outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
                  style={headingStyle}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    updateFeature(i, { title: value });
                  }}
                >
                  {item.title}
                </h3>
                <p
                  className="text-sm text-text-muted outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    updateFeature(i, { text: value });
                  }}
                >
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      );
    }
    if (blockId === "text") {
      const isThankYou = activeTab === "Thank you page";
      return (
        <div className="space-y-4 max-w-2xl mx-auto">
          <div className="prose prose-lg text-text-muted rounded-lg px-2 -mx-2">
            {isThankYou ? (
              <>
                <p
                  className="outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
                  style={{ fontFamily: resolvedStyles.bodyFont }}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    onUpdateBlockContent?.("text", { body: value });
                  }}
                >
                  {body || " "}
                </p>
              </>
            ) : (
              <>
                <p
                  className="outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
                  style={{ fontFamily: resolvedStyles.bodyFont }}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    onUpdateBlockContent?.("text", { body: value });
                  }}
                >
                  {body || " "}
                </p>
              </>
            )}
          </div>
        </div>
      );
    }
    if (blockId === "image") {
      return (
        <div className="relative group">
          {imageContent?.url ? (
            <button
              type="button"
              onClick={() => updateImage()}
              className="block w-full overflow-hidden rounded-xl border border-border"
            >
              <Image
                src={imageContent.url}
                alt={imageContent.alt || ""}
                width={1_200}
                height={800}
                className="h-[400px] w-full object-cover"
                unoptimized
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => updateImage()}
              className="flex h-[400px] w-full items-center justify-center rounded-xl border border-dashed border-border bg-surface-muted text-sm text-text-muted"
            >
              Add an image
            </button>
          )}
        </div>
      );
    }
    if (blockId === "gallery") {
      const roundedClass =
        galleryRounded === "none"
          ? "rounded-none"
          : galleryRounded === "full"
            ? "rounded-full"
            : galleryRounded === "large"
              ? "rounded-2xl"
              : "rounded-lg";
      const cropClass =
        galleryCrop === "original"
          ? "h-auto w-full object-contain"
          : "aspect-square w-full object-cover";
      return (
        <div
          className={`grid gap-4 ${galleryLayout === "gallery" ? "gap-6" : ""}`}
          style={{
            gridTemplateColumns: `repeat(${galleryColumns}, minmax(0, 1fr))`,
          }}
        >
          {galleryContent.length === 0 ? (
            <div className="col-span-full rounded-xl border border-dashed border-border bg-surface-muted p-6 text-center text-sm text-text-muted">
              Add gallery images to showcase the offer.
            </div>
          ) : (
            galleryContent.map((item, index) => (
              <div key={`${item.url}-${index}`} className="space-y-2">
                <button
                  type="button"
                  onClick={() => updateImage(index)}
                  className={`relative overflow-hidden border border-border ${roundedClass}`}
                >
                  <Image
                    src={item.url}
                    alt={item.alt || ""}
                    width={800}
                    height={800}
                    className={cropClass}
                    unoptimized
                  />
                </button>
                <p
                  className="text-xs text-text-muted outline-none focus:ring-2 focus:ring-accent/20 rounded-md px-2 -mx-2"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    updateGalleryItem(index, { caption: value });
                  }}
                >
                  {item.caption || " "}
                </p>
              </div>
            ))
          )}
        </div>
      );
    }
    if (blockId === "social") {
      const platforms = socialContent.platforms ?? [];
      return (
        <div className="space-y-4">
          <h3
            className="text-lg font-semibold text-text outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
            style={headingStyle}
            contentEditable
            suppressContentEditableWarning
            onInput={(event) => {
              const value = event.currentTarget.textContent ?? "";
              onUpdateBlockContent?.("social", { heading: value, platforms });
            }}
          >
            {socialContent.heading || " "}
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {platforms.map((platform, index) => (
              <div
                key={`${platform.label}-${index}`}
                className="rounded-xl border border-border bg-surface p-3 space-y-2"
                style={cardStyle}
              >
                <div
                  className="text-sm font-medium outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-1 -mx-1"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    updateSocial(index, { label: value });
                  }}
                >
                  {platform.label}
                </div>
                <button
                  type="button"
                  className="text-xs text-text-muted underline"
                  onClick={() => {
                    const url = window.prompt(
                      "Social link",
                      platform.url || "",
                    );
                    if (url !== null) {
                      updateSocial(index, { url });
                    }
                  }}
                >
                  Edit link
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="text-xs text-text-muted underline"
            onClick={() => {
              const nextItems = [
                ...platforms,
                { label: "New platform", url: "https://kit.com" },
              ];
              onUpdateBlockContent?.("social", {
                heading: socialContent.heading,
                platforms: nextItems,
              });
            }}
          >
            Add platform
          </button>
        </div>
      );
    }
    if (blockId === "links") {
      const items = linksContent.items ?? [];
      return (
        <div className="space-y-4">
          <h3
            className="text-lg font-semibold text-text outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
            style={headingStyle}
            contentEditable
            suppressContentEditableWarning
            onInput={(event) => {
              const value = event.currentTarget.textContent ?? "";
              onUpdateBlockContent?.("links", { heading: value, items });
            }}
          >
            {linksContent.heading || " "}
          </h3>
          <div className="space-y-2">
            {items.map((item, index) => (
              <div
                key={`${item.label}-${index}`}
                className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2"
                style={cardStyle}
              >
                <div
                  className="text-sm font-medium outline-none focus:ring-2 focus:ring-accent/20 rounded px-1 -mx-1"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    updateLink(index, { label: value });
                  }}
                >
                  {item.label}
                </div>
                <button
                  type="button"
                  className="text-xs text-text-muted underline"
                  onClick={() => {
                    const url = window.prompt("Link URL", item.url || "");
                    if (url !== null) {
                      updateLink(index, { url });
                    }
                  }}
                >
                  Edit link
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="text-xs text-text-muted underline"
            onClick={() => {
              const nextItems = [
                ...items,
                { label: "New link", url: "https://kit.com" },
              ];
              onUpdateBlockContent?.("links", {
                heading: linksContent.heading,
                items: nextItems,
              });
            }}
          >
            Add link
          </button>
        </div>
      );
    }
    if (blockId === "newsletter") {
      const items = newsletterContent.items ?? [];
      return (
        <div className="space-y-4">
          <h3
            className="text-lg font-semibold text-text outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
            style={headingStyle}
            contentEditable
            suppressContentEditableWarning
            onInput={(event) => {
              const value = event.currentTarget.textContent ?? "";
              onUpdateBlockContent?.("newsletter", { heading: value, items });
            }}
          >
            {newsletterContent.heading || " "}
          </h3>
          <div className="grid gap-3">
            {items.map((item, index) => (
              <div
                key={`${item.title}-${index}`}
                className="rounded-xl border border-border bg-surface p-4 space-y-2"
                style={cardStyle}
              >
                <div
                  className="text-sm font-semibold outline-none focus:ring-2 focus:ring-accent/20 rounded px-1 -mx-1"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    updateNewsletter(index, { title: value });
                  }}
                >
                  {item.title}
                </div>
                <div
                  className="text-xs text-text-muted outline-none focus:ring-2 focus:ring-accent/20 rounded px-1 -mx-1"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    updateNewsletter(index, { excerpt: value });
                  }}
                >
                  {item.excerpt || " "}
                </div>
                <div
                  className="text-xs text-text-muted outline-none focus:ring-2 focus:ring-accent/20 rounded px-1 -mx-1"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    updateNewsletter(index, { date: value });
                  }}
                >
                  {item.date || " "}
                </div>
                <button
                  type="button"
                  className="text-xs text-text-muted underline"
                  onClick={() => {
                    const url = window.prompt("Issue URL", item.url || "");
                    if (url !== null) {
                      updateNewsletter(index, { url });
                    }
                  }}
                >
                  Edit link
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="text-xs text-text-muted underline"
            onClick={() => {
              const nextItems = [
                ...items,
                {
                  title: "New issue",
                  excerpt: "Short summary",
                  date: "2026-01-05",
                  url: "https://kit.com",
                },
              ];
              onUpdateBlockContent?.("newsletter", {
                heading: newsletterContent.heading,
                items: nextItems,
              });
            }}
          >
            Add issue
          </button>
        </div>
      );
    }
    if (blockId === "instagram") {
      const items = instagramContent.images ?? [];
      return (
        <div className="space-y-4">
          <h3
            className="text-lg font-semibold text-text outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
            style={headingStyle}
            contentEditable
            suppressContentEditableWarning
            onInput={(event) => {
              const value = event.currentTarget.textContent ?? "";
              onUpdateBlockContent?.("instagram", {
                heading: value,
                images: items,
              });
            }}
          >
            {instagramContent.heading || " "}
          </h3>
          <div className="grid grid-cols-3 gap-3">
            {items.map((item, index) => (
              <button
                key={`${item.url}-${index}`}
                type="button"
                onClick={() => {
                  const url = window.prompt("Image URL", item.url || "");
                  if (!url) {
                    return;
                  }
                  const href = window.prompt("Link URL", item.href || "") || "";
                  updateInstagram(index, { url, href: href || undefined });
                }}
                className="relative aspect-square overflow-hidden rounded-lg border border-border"
              >
                <Image
                  src={item.url}
                  alt={item.alt || ""}
                  width={640}
                  height={640}
                  className="h-full w-full object-cover"
                  unoptimized
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="text-xs text-text-muted underline"
            onClick={() => {
              const url = window.prompt("Image URL");
              if (!url) {
                return;
              }
              const nextItems = [...items, { url }];
              onUpdateBlockContent?.("instagram", {
                heading: instagramContent.heading,
                images: nextItems,
              });
            }}
          >
            Add image
          </button>
        </div>
      );
    }
    if (blockId === "form") {
      return (
        <div
          className="max-w-md mx-auto space-y-4 p-6 rounded-2xl border border-border"
          style={cardStyle}
        >
          <div className="space-y-3">
            {formFields.map((field, index) => {
              if (field.type === "tags") {
                const selectedTagIds = field.tagIds ?? [];
                return (
                  <div key={field.id} className="space-y-2">
                    <label className="block text-sm font-medium text-text mb-1">
                      <span
                        contentEditable
                        suppressContentEditableWarning
                        onInput={(event) => {
                          const value = event.currentTarget.textContent ?? "";
                          updateFormField(index, { label: value });
                        }}
                        className="outline-none focus:ring-2 focus:ring-accent/20 rounded px-1 -mx-1"
                      >
                        {field.label || " "}
                      </span>
                    </label>
                    {selectedTagIds.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border bg-surface-muted px-3 py-2 text-xs text-text-muted">
                        Select tags in the sidebar.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {selectedTagIds.map((tagId) => {
                          const fallback = field.tagOptions?.find(
                            (tag) => tag.id === tagId,
                          )?.name;
                          return (
                            <div
                              key={tagId}
                              className="rounded-full border border-border px-3 py-1 text-xs text-text-muted"
                            >
                              {tagLookup.get(tagId) || fallback || "Tag"}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const placeholder =
                field.placeholder ||
                (field.type === "email" ? "jane@example.com" : "Jane");
              return (
                <div key={field.id} className="space-y-1">
                  <label className="block text-sm font-medium text-text mb-1">
                    <span
                      contentEditable
                      suppressContentEditableWarning
                      onInput={(event) => {
                        const value = event.currentTarget.textContent ?? "";
                        updateFormField(index, { label: value });
                      }}
                      className="outline-none focus:ring-2 focus:ring-accent/20 rounded px-1 -mx-1"
                    >
                      {field.label || " "}
                    </span>
                    {field.required ? (
                      <span className="ml-1 text-xs text-text-muted">*</span>
                    ) : null}
                  </label>
                  <input
                    type={field.type === "email" ? "email" : "text"}
                    placeholder={placeholder}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent"
                    readOnly
                  />
                </div>
              );
            })}
            <button className="w-full rounded-lg bg-black text-white py-2.5 font-medium hover:bg-gray-800 transition">
              <span
                contentEditable
                suppressContentEditableWarning
                onInput={(event) => {
                  const value = event.currentTarget.textContent ?? "";
                  onUpdateBlockContent?.("form", { ctaLabel: value });
                }}
              >
                {ctaLabel}
              </span>
            </button>
          </div>
          <div className="text-center text-xs text-text-muted">
            We respect your privacy. Unsubscribe at any time.
          </div>
        </div>
      );
    }
    if (blockId === "testimonials") {
      return (
        <div className="grid gap-6 sm:grid-cols-2">
          {testimonialsContent.length === 0 ? (
            <div className="col-span-2 rounded-xl border border-dashed border-border bg-surface-muted p-6 text-center text-sm text-text-muted">
              Add testimonials to build trust.
            </div>
          ) : (
            testimonialsContent.map((item, i) => (
              <div
                key={i}
                className="rounded-xl border border-border p-6 space-y-3"
                style={cardStyle}
              >
                <p
                  className="text-sm text-text-muted italic outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(event) => {
                    const value = event.currentTarget.textContent ?? "";
                    updateTestimonial(i, {
                      quote: value.replace(/^\"|\"$/g, ""),
                    });
                  }}
                >
                  &ldquo;{item.quote}&rdquo;
                </p>
                <div className="flex items-center gap-2">
                  <div
                    className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold"
                    style={cardStyle}
                  >
                    {item.name?.[0] || "?"}
                  </div>
                  <div>
                    <div
                      className="text-sm font-medium outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
                      style={headingStyle}
                      contentEditable
                      suppressContentEditableWarning
                      onInput={(event) => {
                        const value = event.currentTarget.textContent ?? "";
                        updateTestimonial(i, { name: value });
                      }}
                    >
                      {item.name}
                    </div>
                    <div
                      className="text-xs text-text-muted outline-none focus:ring-2 focus:ring-accent/20 rounded-lg px-2 -mx-2"
                      contentEditable
                      suppressContentEditableWarning
                      onInput={(event) => {
                        const value = event.currentTarget.textContent ?? "";
                        updateTestimonial(i, { role: value });
                      }}
                    >
                      {item.role}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      );
    }
    return (
      <div className="h-12 rounded-xl border border-border bg-surface-muted" />
    );
  };

  const renderInsertRow = (index: number) => (
    <div className="flex items-center justify-center">
      <details className="group relative">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-text-muted transition hover:text-text">
          <Plus className="h-3 w-3" />
          Add block
        </summary>
        <div className="absolute left-1/2 z-20 mt-2 w-56 -translate-x-1/2 rounded-2xl border border-border bg-surface p-2 shadow-xl">
          {availableBlocks.length === 0 ? (
            <div className="px-3 py-2 text-xs text-text-muted">
              All blocks are already used.
            </div>
          ) : (
            <div className="space-y-1">
              {availableBlocks.map((block) => (
                <button
                  key={block.id}
                  type="button"
                  onClick={(event) => {
                    onInsertBlock(block.id, index);
                    const details = event.currentTarget.closest("details");
                    if (details) {
                      details.removeAttribute("open");
                    }
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs text-text-muted transition hover:bg-surface-muted hover:text-text"
                >
                  <span className="font-medium text-text">{block.label}</span>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-text-muted">
                    {block.category}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </details>
    </div>
  );

  return (
    <div className="rounded-2xl border border-border p-6" style={previewStyle}>
      {resolvedStyles.customCss ? (
        <style dangerouslySetInnerHTML={{ __html: resolvedStyles.customCss }} />
      ) : null}
      <div className="flex items-center justify-between text-xs text-text-muted">
        <span>Canvas</span>
        <span>1200px</span>
      </div>
      <div className="mt-6 space-y-4">
        <button
          type="button"
          onClick={() => onSelectBlock(null)}
          className={`w-full rounded-2xl border px-4 py-6 text-left transition ${
            selectedBlockId
              ? "border-border bg-surface hover:border-text"
              : "border-text bg-surface-muted"
          }`}
        >
          <div className="text-sm font-semibold text-text">Page background</div>
          <div className="mt-2 text-xs text-text-muted">
            Click to edit global styles and layout spacing.
          </div>
        </button>
        {renderInsertRow(0)}
        {blocks.map((block, index) => {
          const isActive = selectedBlockId === block.id;
          return (
            <div
              key={block.id}
              className={`w-full rounded-2xl border px-4 py-6 text-left transition duration-200 ${
                isActive
                  ? "border-text bg-surface-muted"
                  : "border-border bg-surface hover:border-text"
              } ${pulseBlockId === block.id ? "animate-pulse" : ""}`}
              style={cardStyle}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    className="mt-1 rounded-full border border-border p-2 text-text-muted transition hover:text-text"
                    aria-label="Drag handle"
                  >
                    <GripVertical className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectBlock(block.id)}
                    className="text-left"
                  >
                    <div className="text-sm font-semibold text-text">
                      {block.label}
                    </div>
                    <div className="mt-2 text-xs text-text-muted">
                      {block.description}
                    </div>
                  </button>
                </div>
                <div className="flex items-center gap-2 text-text-muted">
                  <button
                    type="button"
                    onClick={() => onMoveBlock(block.id, "up")}
                    disabled={index === 0}
                    className="rounded-full border border-border p-2 text-xs transition hover:text-text disabled:opacity-40"
                  >
                    <ChevronUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveBlock(block.id, "down")}
                    disabled={index === blocks.length - 1}
                    className="rounded-full border border-border p-2 text-xs transition hover:text-text disabled:opacity-40"
                  >
                    <ChevronDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("Remove this block from the page?")) {
                        onRemoveBlock(block.id);
                      }
                    }}
                    className="rounded-full border border-border p-2 text-xs transition hover:text-text"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <div
                onClick={() => onSelectBlock(block.id)}
                className="mt-4 w-full rounded-xl border border-dashed border-border p-4 text-left cursor-pointer"
              >
                {renderPreview(block.id)}
              </div>
              <div className="mt-4">{renderInsertRow(index + 1)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
