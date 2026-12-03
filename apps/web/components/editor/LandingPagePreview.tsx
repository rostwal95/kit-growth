"use client";

import type { CSSProperties } from "react";
import { useEffect, useId, useMemo, useState } from "react";
import Image from "next/image";
import { Zap, Shield, Smartphone } from "lucide-react";
import CaptureHoneypot from "@/components/forms/CaptureHoneypot";
import type { BlockContent, PageSettings } from "@/lib/draftStore";
import { publicImage, publicLink } from "@/lib/publicContentUrls";
import { buildSubmissionPayload, resolveFormFields } from "@/lib/formFields";
import { toast } from "sonner";
import { createBrowserAppServices } from "@/lib/services/browser";

type LandingPagePreviewProps = {
  name: string;
  blockIds: string[];
  settings: PageSettings;
  mode?: "preview" | "public";
  landingPageId?: string;
  showThankYouInitially?: boolean;
};

const normalizeBlockIds = (blockIds: string[]) =>
  Array.from(new Set(blockIds)).filter(Boolean);

const persistSubscriptionCookie = (name: string) => {
  document.cookie = `${name}=true; path=/; max-age=31536000`;
};

export default function LandingPagePreview({
  name,
  blockIds,
  settings,
  mode = "preview",
  landingPageId,
  showThankYouInitially = false,
}: LandingPagePreviewProps) {
  const services = useMemo(() => createBrowserAppServices(), []);
  const formControlPrefix = useId();
  const simulated = services.runtime === "demo";
  const [fieldValues, setFieldValues] = useState<
    Record<string, string | string[]>
  >({});
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedThankYou, setSubmittedThankYou] = useState(false);
  const showThankYou = showThankYouInitially || submittedThankYou;
  const [hasSubscribed, setHasSubscribed] = useState(false);
  const isPublic = mode === "public" && Boolean(landingPageId);

  const cookieName = useMemo(
    () => (landingPageId ? `kit_lp_subscribed_${landingPageId}` : ""),
    [landingPageId],
  );

  useEffect(() => {
    if (!isPublic || simulated || !cookieName) {
      return;
    }
    const cookieValue = document.cookie
      .split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith(`${cookieName}=`));
    if (cookieValue) {
      queueMicrotask(() => setHasSubscribed(true));
    }
  }, [cookieName, isPublic, simulated]);

  const editorContent = showThankYou
    ? settings.editor?.thankYouContent
    : settings.editor?.content;
  const content = editorContent ?? {};
  const activeBlockIds =
    showThankYou && settings.editor?.thankYouBlocks?.length
      ? settings.editor.thankYouBlocks
      : blockIds;
  const styles: PageSettings["styles"] = settings.styles;
  const headline = content.hero?.headline || "";
  const subhead = content.hero?.subhead || "";
  const bodyText = content.text?.body || "";
  const stripTags = (value: string) => value.replace(/<[^>]*>/g, " ");
  const normalizeCopy = (value: string) =>
    stripTags(value)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, " ");
  const normalizedHeadline = normalizeCopy(headline || name || "");
  const normalizedSubhead = normalizeCopy(subhead);
  const normalizedBody = normalizeCopy(bodyText);
  const isSubheadDuplicate =
    normalizedSubhead.length > 0 && normalizedSubhead === normalizedHeadline;
  const isBodyDuplicate =
    normalizedBody.length > 0 &&
    (normalizedBody === normalizedSubhead ||
      normalizedBody === normalizedHeadline);
  const ctaLabel =
    content.form?.ctaLabel || settings.incentive?.button?.text || "Submit";
  const formFields = resolveFormFields(content.form);
  const features = content.features?.items ?? [];
  const image = content.image;
  const imageUrl = publicImage(image?.url, simulated);
  const galleryBlock: NonNullable<BlockContent["gallery"]> =
    content.gallery ?? {
      images: [],
    };
  const gallery = (galleryBlock.images ?? []).flatMap((item) => {
    const url = publicImage(item.url, simulated);
    return url ? [{ ...item, url, href: publicLink(item.href) }] : [];
  });
  const galleryColumns = Math.min(4, Math.max(1, galleryBlock.columns ?? 3));
  const galleryRounded = galleryBlock.rounded ?? "small";
  const galleryCrop = galleryBlock.crop ?? "square";
  const galleryLayout = galleryBlock.layout ?? "grid";
  const testimonials = content.testimonials?.items ?? [];
  const social = content.social ?? { heading: "Follow along", platforms: [] };
  const links = content.links ?? { heading: "Helpful links", items: [] };
  const newsletter = content.newsletter ?? {
    heading: "Recent issues",
    items: [],
  };
  const instagram = content.instagram ?? {
    heading: "From the studio",
    images: [],
  };
  const instagramImages = (instagram.images ?? []).flatMap((item) => {
    const url = publicImage(item.url, simulated);
    return url ? [{ ...item, url, href: publicLink(item.href) }] : [];
  });
  const featureIcons = [Zap, Shield, Smartphone];
  const ctaBackground =
    settings.incentive?.button?.backgroundColor || "#111111";
  const ctaText = settings.incentive?.button?.textColor || "#FFFFFF";
  const ctaRadius = settings.incentive?.button?.radius || "small";
  const ctaWidth = settings.incentive?.button?.width || "full";
  const ctaSize = settings.incentive?.button?.size || "medium";
  const successAction = simulated
    ? "message"
    : settings.general?.successAction || "message";
  const successMessage = simulated
    ? "Test signup saved in this browser. No email was sent."
    : settings.general?.successMessage ||
      "Thanks for subscribing! Check your inbox for the next steps.";
  const returnVisitorBehavior =
    settings.advanced?.returnVisitorBehavior || "show_form";
  const returnVisitorMessage =
    settings.advanced?.returnVisitorMessage ||
    "You are already subscribed. Stay tuned for new updates.";
  const radiusMap: Record<string, string> = {
    none: "0px",
    small: "8px",
    large: "16px",
    full: "999px",
  };
  const sizeMap: Record<string, string> = {
    small: "8px 12px",
    medium: "10px 16px",
    large: "12px 20px",
  };
  const updateFieldValue = (fieldId: string, value: string | string[]) => {
    setFieldValues((prev) => ({ ...prev, [fieldId]: value }));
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
    styles.backgroundColor,
    styles.backgroundAlpha,
  );
  const backgroundOverlay = pageBackground;
  const backgroundImageUrl = publicImage(styles.backgroundImageUrl, simulated);
  const previewStyle: CSSProperties = {
    backgroundColor: pageBackground,
    fontFamily: styles.bodyFont,
  };
  if (backgroundImageUrl) {
    previewStyle.backgroundImage = `linear-gradient(${backgroundOverlay}, ${backgroundOverlay}), url(${JSON.stringify(backgroundImageUrl)})`;
    previewStyle.backgroundSize = styles.backgroundImageSize || "cover";
    previewStyle.backgroundPosition =
      styles.backgroundImagePosition || "center";
    previewStyle.backgroundRepeat = "no-repeat";
  }
  const headingStyle = { fontFamily: styles.headingFont };
  const cardStyle = { backgroundColor: styles.cardColor };
  const renderHeroSection = (className: string) => (
    <section className={className}>
      <h1
        className="text-4xl font-semibold leading-tight text-text sm:text-5xl"
        style={headingStyle}
      >
        {headline || name || ""}
      </h1>
      {subhead && !isSubheadDuplicate ? (
        <p className="text-base text-text-muted sm:text-lg">{subhead}</p>
      ) : null}
    </section>
  );

  const renderFormBlock = (layout: "stacked" | "split" = "stacked") => {
    if (showThankYou) {
      return null;
    }

    const wrapperClass =
      layout === "split" ? "w-full max-w-md lg:ml-auto" : "max-w-md mx-auto";

    if (isPublic) {
      if (submitted && successAction === "message") {
        return (
          <section
            className={`${wrapperClass} space-y-4 rounded-2xl border border-border p-6`}
            style={cardStyle}
          >
            <div role="status" className="text-center text-sm text-text-muted">
              {successMessage}
            </div>
          </section>
        );
      }

      if (hasSubscribed && returnVisitorBehavior === "hide_form") {
        return null;
      }

      if (hasSubscribed && returnVisitorBehavior === "custom_content") {
        return (
          <section
            className={`${wrapperClass} space-y-4 rounded-2xl border border-border p-6`}
            style={cardStyle}
          >
            <div className="text-center text-sm text-text-muted">
              {returnVisitorMessage}
            </div>
          </section>
        );
      }

      return (
        <section
          className={`${wrapperClass} space-y-4 rounded-2xl border border-border p-6 shadow-sm`}
          style={cardStyle}
        >
          <form className="space-y-3" onSubmit={handleSubmit}>
            <CaptureHoneypot />
            {formFields.map((field) => {
              const fieldControlId = `${formControlPrefix}-${field.id}`;
              if (field.type === "tags") {
                const options =
                  field.tagOptions ??
                  (field.tagIds ?? []).map((id) => ({ id, name: id }));
                const selection = field.selection || "multi";
                const selected = fieldValues[field.id];
                return (
                  <div key={field.id} className="space-y-2">
                    {selection === "single" ? (
                      <label
                        htmlFor={fieldControlId}
                        className="block text-sm font-medium text-text mb-1"
                      >
                        {field.label}
                      </label>
                    ) : (
                      <p className="block text-sm font-medium text-text mb-1">
                        {field.label}
                      </p>
                    )}
                    {options.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border bg-surface-muted px-3 py-2 text-xs text-text-muted">
                        Tag options are not configured yet.
                      </div>
                    ) : selection === "single" ? (
                      <select
                        id={fieldControlId}
                        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none"
                        value={typeof selected === "string" ? selected : ""}
                        onChange={(event) =>
                          updateFieldValue(field.id, event.target.value)
                        }
                      >
                        <option value="">Select a tag</option>
                        {options.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="space-y-2">
                        {options.map((option) => {
                          const selectedValues = Array.isArray(selected)
                            ? selected
                            : [];
                          const isChecked = selectedValues.includes(option.id);
                          return (
                            <label
                              key={option.id}
                              className="flex items-center gap-2 text-sm text-text"
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  const next = isChecked
                                    ? selectedValues.filter(
                                        (value) => value !== option.id,
                                      )
                                    : [...selectedValues, option.id];
                                  updateFieldValue(field.id, next);
                                }}
                              />
                              {option.name}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const value =
                typeof fieldValues[field.id] === "string"
                  ? (fieldValues[field.id] as string)
                  : "";
              return (
                <div key={field.id} className="space-y-1">
                  <label
                    htmlFor={fieldControlId}
                    className="block text-sm font-medium text-text mb-1"
                  >
                    {field.label}
                    {field.required ? (
                      <span className="ml-1 text-xs text-text-muted">*</span>
                    ) : null}
                  </label>
                  <input
                    id={fieldControlId}
                    type={field.type === "email" ? "email" : "text"}
                    required={field.required}
                    placeholder={field.placeholder || ""}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none"
                    value={value}
                    onChange={(event) =>
                      updateFieldValue(field.id, event.target.value)
                    }
                  />
                </div>
              );
            })}
            <div
              className={ctaWidth === "full" ? "w-full" : "flex justify-center"}
            >
              <button
                type="submit"
                disabled={isSubmitting}
                className={`font-medium transition ${ctaWidth === "full" ? "w-full" : ""} ${
                  isSubmitting ? "opacity-70" : ""
                }`}
                style={{
                  backgroundColor: ctaBackground,
                  color: ctaText,
                  borderRadius: radiusMap[ctaRadius] || radiusMap.small,
                  padding: sizeMap[ctaSize] || sizeMap.medium,
                }}
              >
                {isSubmitting ? "Submitting..." : ctaLabel}
              </button>
            </div>
          </form>
          <div className="text-center text-xs text-text-muted">
            {simulated
              ? "Use a fictional address for this simulated signup."
              : "We respect your privacy. Unsubscribe at any time."}
          </div>
        </section>
      );
    }

    return (
      <section
        className={`${wrapperClass} space-y-4 rounded-2xl border border-border p-6 shadow-sm`}
        style={cardStyle}
      >
        <div className="space-y-3">
          {formFields.map((field) => (
            <div key={field.id} className="space-y-1">
              <p className="block text-sm font-medium text-text mb-1">
                {field.label}
              </p>
              {field.type === "tags" ? (
                <div className="rounded-lg border border-dashed border-border bg-surface-muted px-3 py-2 text-xs text-text-muted">
                  Tag selector
                </div>
              ) : (
                <input
                  aria-label={field.label}
                  type={field.type === "email" ? "email" : "text"}
                  placeholder={field.placeholder || ""}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none"
                  disabled
                />
              )}
            </div>
          ))}
          <div
            className={ctaWidth === "full" ? "w-full" : "flex justify-center"}
          >
            <button
              type="button"
              disabled
              className={`font-medium transition ${ctaWidth === "full" ? "w-full" : ""}`}
              style={{
                backgroundColor: ctaBackground,
                color: ctaText,
                borderRadius: radiusMap[ctaRadius] || radiusMap.small,
                padding: sizeMap[ctaSize] || sizeMap.medium,
              }}
            >
              {ctaLabel}
            </button>
          </div>
        </div>
        <div className="text-center text-xs text-text-muted">
          We respect your privacy. Unsubscribe at any time.
        </div>
      </section>
    );
  };

  const resolvedBlocks = normalizeBlockIds(activeBlockIds);
  const hasTextBlock = resolvedBlocks.includes("text");
  const heroIndex = resolvedBlocks.indexOf("hero");
  const formIndex = resolvedBlocks.indexOf("form");
  const combineHeroForm =
    heroIndex !== -1 &&
    formIndex !== -1 &&
    heroIndex < formIndex &&
    formIndex - heroIndex === 1;
  const formBlockForHero = combineHeroForm ? renderFormBlock("split") : null;

  const renderBlock = (blockId: string) => {
    switch (blockId) {
      case "hero":
        if (combineHeroForm && formBlockForHero) {
          return (
            <section className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] items-start">
              <div className="space-y-6 text-center lg:text-left">
                {renderHeroSection("space-y-4")}
                {bodyText && !isBodyDuplicate && !hasTextBlock ? (
                  <p className="text-base text-text-muted sm:text-lg">
                    {bodyText}
                  </p>
                ) : null}
              </div>
              {formBlockForHero}
            </section>
          );
        }
        return renderHeroSection("space-y-4 text-center");
      case "features":
        return (
          <section className="grid w-full max-w-4xl gap-8 sm:grid-cols-3 mx-auto">
            {features.length === 0 ? (
              <div className="col-span-3 rounded-xl border border-dashed border-border bg-surface-muted p-6 text-center text-sm text-text-muted">
                No feature highlights yet.
              </div>
            ) : (
              features.map((item, index) => {
                const Icon = featureIcons[index % featureIcons.length];
                return (
                  <div
                    key={`${item.title}-${index}`}
                    className="space-y-3 text-center"
                  >
                    <div
                      className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl text-text"
                      style={cardStyle}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <h3
                      className="font-semibold text-text"
                      style={headingStyle}
                    >
                      {item.title}
                    </h3>
                    <p className="text-sm text-text-muted">{item.text}</p>
                  </div>
                );
              })
            )}
          </section>
        );
      case "text":
        if (!bodyText || isBodyDuplicate) {
          return null;
        }
        return (
          <section className="space-y-4 max-w-2xl mx-auto text-center">
            <p className="text-base leading-relaxed text-text-muted">
              {bodyText}
            </p>
          </section>
        );
      case "image":
        return (
          <section className="space-y-4">
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt={image?.alt || ""}
                width={1_200}
                height={800}
                className="h-[420px] w-full rounded-xl border border-border object-cover"
                unoptimized
              />
            ) : (
              <div className="flex h-[420px] w-full items-center justify-center rounded-xl border border-dashed border-border bg-surface-muted text-sm text-text-muted">
                No image selected.
              </div>
            )}
          </section>
        );
      case "gallery":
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
          <section
            className={`grid gap-4 ${galleryLayout === "gallery" ? "gap-6" : ""}`}
            style={{
              gridTemplateColumns: `repeat(${galleryColumns}, minmax(0, 1fr))`,
            }}
          >
            {gallery.length === 0 ? (
              <div className="col-span-full rounded-xl border border-dashed border-border bg-surface-muted p-6 text-center text-sm text-text-muted">
                No gallery images yet.
              </div>
            ) : (
              gallery.map((item, index) => (
                <div key={`${item.url}-${index}`} className="space-y-2">
                  {item.href ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noreferrer"
                      className={`block overflow-hidden border border-border ${roundedClass}`}
                    >
                      <Image
                        src={item.url}
                        alt={item.alt || ""}
                        width={800}
                        height={800}
                        className={cropClass}
                        unoptimized
                      />
                    </a>
                  ) : (
                    <div
                      className={`overflow-hidden border border-border ${roundedClass}`}
                    >
                      <Image
                        src={item.url}
                        alt={item.alt || ""}
                        width={800}
                        height={800}
                        className={cropClass}
                        unoptimized
                      />
                    </div>
                  )}
                  {item.caption ? (
                    <p className="text-xs text-text-muted">{item.caption}</p>
                  ) : null}
                </div>
              ))
            )}
          </section>
        );
      case "form":
        if (combineHeroForm) {
          return null;
        }
        return renderFormBlock();
      case "testimonials":
        return (
          <section className="grid gap-6 sm:grid-cols-2">
            {testimonials.length === 0 ? (
              <div className="col-span-2 rounded-xl border border-dashed border-border bg-surface-muted p-6 text-center text-sm text-text-muted">
                No testimonials yet.
              </div>
            ) : (
              testimonials.map((item, index) => (
                <div
                  key={`${item.name}-${index}`}
                  className="rounded-xl border border-border p-6 space-y-3"
                  style={cardStyle}
                >
                  <p className="text-sm text-text-muted italic">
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
                      <div className="text-sm font-medium" style={headingStyle}>
                        {item.name}
                      </div>
                      <div className="text-xs text-text-muted">{item.role}</div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>
        );
      case "social":
        return (
          <section className="space-y-4">
            <h3
              className="text-xl font-semibold text-text"
              style={headingStyle}
            >
              {social.heading}
            </h3>
            <div className="flex flex-wrap gap-3">
              {social.platforms.map((platform, index) => (
                <a
                  key={`${platform.label}-${index}`}
                  href={publicLink(platform.url)}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-border bg-surface px-4 py-2 text-sm text-text"
                  style={cardStyle}
                >
                  {platform.label}
                </a>
              ))}
            </div>
          </section>
        );
      case "links":
        return (
          <section className="space-y-4">
            <h3
              className="text-xl font-semibold text-text"
              style={headingStyle}
            >
              {links.heading}
            </h3>
            <div className="space-y-2">
              {links.items.map((item, index) => (
                <a
                  key={`${item.label}-${index}`}
                  href={publicLink(item.url)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3 text-sm text-text"
                  style={cardStyle}
                >
                  <span>{item.label}</span>
                  <span className="text-text-muted">Visit</span>
                </a>
              ))}
            </div>
          </section>
        );
      case "newsletter":
        return (
          <section className="space-y-4">
            <h3
              className="text-xl font-semibold text-text"
              style={headingStyle}
            >
              {newsletter.heading}
            </h3>
            <div className="grid gap-4">
              {newsletter.items.map((item, index) => (
                <div
                  key={`${item.title}-${index}`}
                  className="rounded-xl border border-border bg-surface p-4 space-y-2"
                  style={cardStyle}
                >
                  <div className="text-xs text-text-muted">{item.date}</div>
                  <div
                    className="text-sm font-semibold text-text"
                    style={headingStyle}
                  >
                    {item.title}
                  </div>
                  {item.excerpt ? (
                    <div className="text-xs text-text-muted">
                      {item.excerpt}
                    </div>
                  ) : null}
                  {item.url ? (
                    <a
                      href={publicLink(item.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-text underline"
                    >
                      Read more
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        );
      case "instagram":
        return (
          <section className="space-y-4">
            <h3
              className="text-xl font-semibold text-text"
              style={headingStyle}
            >
              {instagram.heading}
            </h3>
            <div className="grid grid-cols-3 gap-3">
              {instagramImages.map((item, index) =>
                item.href ? (
                  <a
                    key={`${item.url}-${index}`}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-lg border border-border"
                  >
                    <Image
                      src={item.url}
                      alt={item.alt || ""}
                      width={640}
                      height={640}
                      className="h-full w-full object-cover"
                      unoptimized
                    />
                  </a>
                ) : (
                  <div
                    key={`${item.url}-${index}`}
                    className="overflow-hidden rounded-lg border border-border"
                  >
                    <Image
                      src={item.url}
                      alt={item.alt || ""}
                      width={640}
                      height={640}
                      className="h-full w-full object-cover"
                      unoptimized
                    />
                  </div>
                ),
              )}
            </div>
          </section>
        );
      default:
        return (
          <div className="h-12 rounded-xl border border-border bg-surface-muted" />
        );
    }
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isPublic || !landingPageId) {
      return;
    }
    const website = String(
      new FormData(event.currentTarget).get("website") ?? "",
    ).trim();
    const submissionPayload = buildSubmissionPayload(formFields, fieldValues);
    if (!submissionPayload.email) {
      toast.error("Email is required");
      return;
    }
    setIsSubmitting(true);
    try {
      const utmParams: Record<string, string> = {};
      const searchParams = new URLSearchParams(window.location.search);
      ["source", "medium", "campaign", "term", "content"].forEach((key) => {
        const value = searchParams.get(`utm_${key}`);
        if (value) {
          utmParams[key] = value;
        }
      });

      if (!simulated || !website) {
        await services.growthContent.submitLandingPage(landingPageId, {
          email: submissionPayload.email,
          first_name: submissionPayload.first_name,
          last_name: submissionPayload.last_name,
          custom_fields: submissionPayload.custom_fields,
          tag_ids: submissionPayload.tag_ids,
          referrer: document.referrer || undefined,
          utm: Object.keys(utmParams).length ? utmParams : undefined,
          website: website || undefined,
        });
      }
      setSubmitted(true);
      if (website) return;
      setHasSubscribed(true);
      if (!simulated && cookieName) {
        persistSubscriptionCookie(cookieName);
      }

      const destination = publicLink(settings.general?.redirectUrl);
      if (successAction === "redirect_external" && destination) {
        window.location.assign(destination);
        return;
      }

      if (successAction === "redirect_thank_you") {
        setSubmittedThankYou(true);
      }
    } catch (error) {
      console.error("Landing page submission failed", error);
      toast.error(
        error instanceof Error && "status" in error && error.status === 429
          ? "Too many signups. Please try again in a minute."
          : "Submission failed",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="w-full" style={previewStyle}>
      <div className="mx-auto w-full max-w-6xl space-y-16 px-6 py-12 sm:px-8 lg:px-12">
        {resolvedBlocks.map((blockId) => {
          const rendered = renderBlock(blockId);
          if (!rendered) {
            return null;
          }
          return <div key={blockId}>{rendered}</div>;
        })}
      </div>
    </div>
  );
}
