"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { Check, CloudUpload, Crop, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BlockContent, FormField, PageSettings } from "@/lib/draftStore";
import { resolveApiUrl, type Tag } from "@/lib/api";
import {
  createFieldId,
  normalizeCustomFieldKey,
  resolveFormFields,
  DEFAULT_FORM_FIELDS,
} from "@/lib/formFields";
import { FONT_FAMILIES } from "@/lib/fonts";
import { createBrowserAppServices } from "@/lib/services/browser";

type ContextSidebarProps = {
  mode: "global" | "image" | "gallery" | "form" | "features";
  selectionLabel?: string;
  styles?: PageSettings["styles"];
  onStylesChange?: (styles: PageSettings["styles"]) => void;
  gallery?: BlockContent["gallery"];
  onGalleryChange?: (
    updates: Partial<NonNullable<BlockContent["gallery"]>>,
  ) => void;
  form?: BlockContent["form"];
  onFormChange?: (updates: Partial<NonNullable<BlockContent["form"]>>) => void;
  tags?: Tag[];
};

const fontOptions = {
  heading: [
    { label: "Playfair Display", value: FONT_FAMILIES.playfair },
    { label: "Merriweather", value: FONT_FAMILIES.merriweather },
    { label: "Inter", value: FONT_FAMILIES.inter },
  ],
  body: [
    { label: "Roboto", value: FONT_FAMILIES.roboto },
    { label: "Open Sans", value: FONT_FAMILIES.openSans },
    { label: "Lato", value: FONT_FAMILIES.lato },
  ],
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const alphaToPercent = (value: number) => Math.round(clamp(value, 0, 1) * 100);

export default function ContextSidebar({
  mode,
  selectionLabel,
  styles,
  onStylesChange,
  gallery,
  onGalleryChange,
  form,
  onFormChange,
  tags,
}: ContextSidebarProps) {
  const services = useMemo(() => createBrowserAppServices(), []);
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
    ...(styles ?? {}),
  };

  const updateStyles = (updates: Partial<PageSettings["styles"]>) => {
    onStylesChange?.({ ...resolvedStyles, ...updates });
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isBackgroundEditorOpen, setIsBackgroundEditorOpen] = useState(false);
  const [isUploadingBackground, setIsUploadingBackground] = useState(false);
  const [backgroundUploadError, setBackgroundUploadError] = useState<
    string | null
  >(null);

  const backgroundImageUrl = resolvedStyles.backgroundImageUrl?.trim() || "";
  const resolvedBackgroundUrl = backgroundImageUrl
    ? resolveApiUrl(backgroundImageUrl)
    : "";
  const backgroundImageSize = resolvedStyles.backgroundImageSize || "cover";
  const backgroundImagePosition =
    resolvedStyles.backgroundImagePosition || "center";

  const handleBackgroundUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleBackgroundFileChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setIsUploadingBackground(true);
    setBackgroundUploadError(null);
    try {
      const asset = await services.media.uploadImage(file);
      updateStyles({
        backgroundImageUrl: asset.url,
        backgroundImageSize: backgroundImageSize || "cover",
        backgroundImagePosition: backgroundImagePosition || "center",
      });
      setIsBackgroundEditorOpen(true);
    } catch (error) {
      setBackgroundUploadError(
        error instanceof Error ? error.message : "Unable to upload image.",
      );
    } finally {
      setIsUploadingBackground(false);
      event.target.value = "";
    }
  };

  const handleBackgroundUrlChange = (value: string) => {
    updateStyles({ backgroundImageUrl: value });
  };

  const handleRemoveBackground = () => {
    updateStyles({ backgroundImageUrl: "" });
  };

  const resolvedGallery = gallery ?? {
    images: [],
    layout: "grid",
    columns: 3,
    rounded: "small",
    crop: "square",
  };

  const formContent = form ?? {};
  const formFields = resolveFormFields(formContent);
  const tagOptions = tags ?? [];
  const baseFieldMap: Record<string, FormField> = {
    first_name: DEFAULT_FORM_FIELDS.find(
      (field) => field.type === "first_name",
    ) ?? {
      id: "first_name",
      label: "First name",
      type: "first_name",
      required: false,
      placeholder: "Jane",
    },
    last_name: {
      id: "last_name",
      label: "Last name",
      type: "last_name",
      required: false,
      placeholder: "Smith",
    },
    email: DEFAULT_FORM_FIELDS.find((field) => field.type === "email") ?? {
      id: "email",
      label: "Email address",
      type: "email",
      required: true,
      placeholder: "jane@example.com",
    },
  };

  const updateFormFields = (nextFields: FormField[]) => {
    onFormChange?.({ fields: nextFields });
  };

  const updateFieldAt = (index: number, updates: Partial<FormField>) => {
    const nextFields = [...formFields];
    const current = nextFields[index];
    if (!current) {
      return;
    }
    let nextField: FormField = { ...current, ...updates };
    if (
      current.type === "custom" &&
      updates.label &&
      (!current.key || current.key === normalizeCustomFieldKey(current.label))
    ) {
      nextField = {
        ...nextField,
        key: normalizeCustomFieldKey(String(updates.label)),
      };
    }
    nextFields[index] = nextField;
    updateFormFields(nextFields);
  };

  const insertBeforeEmail = (nextFields: FormField[], field: FormField) => {
    const emailIndex = nextFields.findIndex(
      (existing) => existing.type === "email",
    );
    if (emailIndex === -1) {
      return [...nextFields, field];
    }
    const copy = [...nextFields];
    copy.splice(emailIndex, 0, field);
    return copy;
  };

  const setBaseFieldEnabled = (
    type: "first_name" | "last_name",
    enabled: boolean,
  ) => {
    let nextFields = formFields.filter((field) => field.type !== type);
    if (enabled) {
      nextFields = insertBeforeEmail(nextFields, { ...baseFieldMap[type] });
    }
    updateFormFields(nextFields);
  };

  const addCustomField = () => {
    const label = "Custom field";
    const customFieldCount = formFields.filter(
      (field) => field.type === "custom",
    ).length;
    const key = `${normalizeCustomFieldKey(label) || "custom"}_${customFieldCount + 1}`;
    const field: FormField = {
      id: createFieldId("custom"),
      label,
      type: "custom",
      key,
      required: false,
      placeholder: "",
    };
    const nextFields = [...formFields, field];
    updateFormFields(nextFields);
  };

  const addTagField = () => {
    const field: FormField = {
      id: createFieldId("tags"),
      label: "Topics",
      type: "tags",
      selection: "multi",
      tagIds: [],
    };
    const nextFields = [...formFields, field];
    updateFormFields(nextFields);
  };

  const removeFieldAt = (index: number) => {
    const nextFields = formFields.filter((_, idx) => idx !== index);
    updateFormFields(nextFields);
  };

  return (
    <aside className="relative z-30 flex h-full w-80 flex-col border-l border-border bg-surface pointer-events-auto">
      <div className="border-b border-border p-4">
        <h2 className="font-semibold text-text">
          {mode === "global"
            ? "General styles"
            : mode === "image"
              ? "Image settings"
              : mode === "gallery"
                ? "Gallery settings"
                : mode === "features"
                  ? "Features settings"
                  : "Form settings"}
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {mode === "global" && (
          <>
            {/* Page Selection */}
            <div className="rounded-lg border border-border bg-surface p-3 flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white">
                <Check className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-medium text-text">
                  {selectionLabel || "Cypress"}
                </div>
                <div className="text-xs text-text-muted">Page</div>
              </div>
            </div>

            <div className="text-xs text-text-muted">
              You can customize each element on the page by clicking on it. Here
              are some other styles specific to this page.
            </div>

            {/* Typography */}
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-medium text-text-muted">
                  Headings
                </label>
                <select
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-brand focus:outline-none"
                  value={resolvedStyles.headingFont}
                  onChange={(event) =>
                    updateStyles({ headingFont: event.target.value })
                  }
                >
                  {fontOptions.heading.map((font) => (
                    <option key={font.label} value={font.value}>
                      {font.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-text-muted">
                  Body
                </label>
                <select
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text focus:border-brand focus:outline-none"
                  value={resolvedStyles.bodyFont}
                  onChange={(event) =>
                    updateStyles({ bodyFont: event.target.value })
                  }
                >
                  {fontOptions.body.map((font) => (
                    <option key={font.label} value={font.value}>
                      {font.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Background */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-text-muted">
                Background
              </label>
              <div className="rounded-lg border border-border bg-surface p-3 space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleBackgroundFileChange}
                />
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleBackgroundUploadClick}
                    disabled={isUploadingBackground}
                    className={`flex h-12 w-16 items-center justify-center rounded bg-surface-muted transition ${
                      isUploadingBackground
                        ? "cursor-not-allowed opacity-60"
                        : "hover:bg-border"
                    }`}
                  >
                    <CloudUpload className="h-5 w-5 text-text-muted" />
                  </button>
                  <div className="flex-1 space-y-1">
                    <div className="text-[10px] font-medium text-text-muted uppercase">
                      Color
                    </div>
                    <div className="flex items-center gap-2 rounded border border-border bg-surface px-2 py-1">
                      <input
                        type="color"
                        className="h-4 w-4 rounded border border-border bg-surface p-0"
                        value={resolvedStyles.backgroundColor}
                        onChange={(event) =>
                          updateStyles({ backgroundColor: event.target.value })
                        }
                      />
                      <span className="text-xs text-text">
                        {resolvedStyles.backgroundColor}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsBackgroundEditorOpen((prev) => !prev)}
                    className="flex items-center gap-1.5 rounded border border-border bg-surface px-2 py-1 text-xs font-medium text-text hover:bg-surface-muted transition"
                    aria-expanded={isBackgroundEditorOpen}
                  >
                    <Crop className="h-3 w-3" />
                    Edit & crop
                  </button>

                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between text-[10px] font-medium text-text-muted uppercase">
                      <span>Transparency</span>
                      <span>
                        {alphaToPercent(resolvedStyles.backgroundAlpha)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={alphaToPercent(resolvedStyles.backgroundAlpha)}
                      onChange={(event) =>
                        updateStyles({
                          backgroundAlpha: clamp(
                            Number(event.target.value) / 100,
                            0,
                            1,
                          ),
                        })
                      }
                      className="h-1 w-full appearance-none rounded-full bg-border [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-brand"
                    />
                  </div>
                </div>
                {backgroundUploadError ? (
                  <div className="text-xs text-red-600">
                    {backgroundUploadError}
                  </div>
                ) : null}
                {isBackgroundEditorOpen ? (
                  <div className="space-y-3 rounded-lg border border-border bg-surface-muted p-3">
                    <div className="text-[10px] font-medium text-text-muted uppercase">
                      Background image
                    </div>
                    {resolvedBackgroundUrl ? (
                      <div
                        className="h-20 rounded-md border border-border"
                        style={{
                          backgroundImage: `url(${resolvedBackgroundUrl})`,
                          backgroundPosition: backgroundImagePosition,
                          backgroundSize: backgroundImageSize,
                          backgroundRepeat: "no-repeat",
                        }}
                      />
                    ) : (
                      <div className="text-xs text-text-muted">
                        Upload an image or paste a URL to add a background.
                      </div>
                    )}
                    <label className="block text-xs text-text-muted">
                      Image URL
                      <input
                        className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-text"
                        value={backgroundImageUrl}
                        onChange={(event) =>
                          handleBackgroundUrlChange(event.target.value)
                        }
                        placeholder="https://..."
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-xs text-text-muted">
                        Fit
                        <select
                          className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-text"
                          value={backgroundImageSize}
                          onChange={(event) =>
                            updateStyles({
                              backgroundImageSize: event.target.value as
                                "cover" | "contain" | "auto",
                            })
                          }
                        >
                          <option value="cover">Cover</option>
                          <option value="contain">Contain</option>
                          <option value="auto">Auto</option>
                        </select>
                      </label>
                      <label className="block text-xs text-text-muted">
                        Position
                        <select
                          className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-text"
                          value={backgroundImagePosition}
                          onChange={(event) =>
                            updateStyles({
                              backgroundImagePosition: event.target.value as
                                "center" | "top" | "bottom" | "left" | "right",
                            })
                          }
                        >
                          <option value="center">Center</option>
                          <option value="top">Top</option>
                          <option value="bottom">Bottom</option>
                          <option value="left">Left</option>
                          <option value="right">Right</option>
                        </select>
                      </label>
                    </div>
                    <div className="flex justify-between gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleRemoveBackground}
                        disabled={!backgroundImageUrl}
                      >
                        Remove image
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Card Color */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-text-muted">
                Card color
              </label>
              <div className="flex items-center gap-2 rounded border border-border bg-surface px-2 py-1.5 w-40">
                <input
                  type="color"
                  className="h-4 w-4 rounded border border-border bg-surface p-0"
                  value={resolvedStyles.cardColor}
                  onChange={(event) =>
                    updateStyles({ cardColor: event.target.value })
                  }
                />
                <span className="text-xs text-text">
                  {resolvedStyles.cardColor}
                </span>
              </div>
            </div>

            {/* Custom CSS */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-text-muted">
                Custom CSS
              </label>
              <textarea
                className="h-24 w-full rounded-lg border border-border bg-surface p-2 text-xs font-mono text-text focus:border-brand focus:outline-none resize-none"
                placeholder=".my-class { ... }"
                value={resolvedStyles.customCss}
                onChange={(event) =>
                  updateStyles({ customCss: event.target.value })
                }
              />
            </div>
          </>
        )}

        {mode === "image" && (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-surface-muted p-4">
              <div className="text-xs text-text-muted">Selected image</div>
              <div className="mt-3 h-32 rounded-lg border border-border bg-surface" />
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm">
                Replace
              </Button>
              <Button variant="secondary" size="sm">
                Crop
              </Button>
            </div>
            <label className="block text-xs text-text-muted">
              Corner radius
              <input
                type="range"
                min={0}
                max={32}
                defaultValue={12}
                className="mt-3 w-full"
              />
            </label>
          </div>
        )}

        {mode === "gallery" && (
          <div className="space-y-4">
            <label className="block text-xs text-text-muted">
              Layout
              <select
                className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text"
                value={resolvedGallery.layout || "grid"}
                onChange={(event) =>
                  onGalleryChange?.({
                    layout: event.target.value as "grid" | "gallery",
                  })
                }
              >
                <option value="grid">Grid</option>
                <option value="gallery">Gallery</option>
              </select>
            </label>
            <label className="block text-xs text-text-muted">
              Columns
              <select
                className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text"
                value={resolvedGallery.columns || 3}
                onChange={(event) =>
                  onGalleryChange?.({ columns: Number(event.target.value) })
                }
              >
                <option value={2}>2</option>
                <option value={3}>3</option>
                <option value={4}>4</option>
              </select>
            </label>
            <label className="block text-xs text-text-muted">
              Corner radius
              <select
                className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text"
                value={resolvedGallery.rounded || "small"}
                onChange={(event) =>
                  onGalleryChange?.({
                    rounded: event.target.value as
                      "none" | "small" | "large" | "full",
                  })
                }
              >
                <option value="none">None</option>
                <option value="small">Small</option>
                <option value="large">Large</option>
                <option value="full">Full</option>
              </select>
            </label>
            <label className="block text-xs text-text-muted">
              Crop
              <select
                className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text"
                value={resolvedGallery.crop || "square"}
                onChange={(event) =>
                  onGalleryChange?.({
                    crop: event.target.value as "original" | "square",
                  })
                }
              >
                <option value="square">Square</option>
                <option value="original">Original</option>
              </select>
            </label>
            <div className="text-xs text-text-muted">
              Captions and links are edited directly under each image.
            </div>
          </div>
        )}

        {mode === "features" && (
          <div className="space-y-4">
            <label className="block text-xs text-text-muted">
              Layout
              <select className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text">
                <option>3 Columns</option>
                <option>2 Columns</option>
                <option>List view</option>
              </select>
            </label>
            <label className="block text-xs text-text-muted">
              Icon style
              <select className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text">
                <option>Rounded square</option>
                <option>Circle</option>
                <option>None</option>
              </select>
            </label>
            <div className="space-y-2">
              <label className="text-xs font-medium text-text-muted">
                Icon color
              </label>
              <div className="flex items-center gap-2 rounded border border-border bg-surface px-2 py-1.5 w-32">
                <div className="h-4 w-4 rounded border border-border bg-text" />
                <span className="text-xs text-text">#000000</span>
              </div>
            </div>
          </div>
        )}

        {mode === "form" && (
          <div className="space-y-6">
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-text">Fields</h3>
              <div className="space-y-2">
                <label className="flex items-center justify-between rounded-lg border border-border bg-surface p-3 text-sm text-text">
                  <span>First name</span>
                  <input
                    type="checkbox"
                    checked={formFields.some(
                      (field) => field.type === "first_name",
                    )}
                    onChange={(event) =>
                      setBaseFieldEnabled("first_name", event.target.checked)
                    }
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-border bg-surface p-3 text-sm text-text">
                  <span>Last name</span>
                  <input
                    type="checkbox"
                    checked={formFields.some(
                      (field) => field.type === "last_name",
                    )}
                    onChange={(event) =>
                      setBaseFieldEnabled("last_name", event.target.checked)
                    }
                  />
                </label>
                <div className="flex items-center justify-between rounded-lg border border-border bg-surface p-3 text-sm text-text">
                  <span>Email address</span>
                  <span className="text-xs text-text-muted">(Required)</span>
                </div>
              </div>
              <div className="grid gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={addCustomField}
                >
                  + Add custom field
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={addTagField}
                >
                  + Add tag field
                </Button>
              </div>
            </div>

            <div className="space-y-4">
              {formFields
                .map((field, index) => ({ field, index }))
                .filter(
                  ({ field }) =>
                    field.type === "custom" || field.type === "tags",
                )
                .map(({ field, index }) => (
                  <div
                    key={field.id}
                    className="rounded-xl border border-border bg-surface p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text"
                        value={field.label}
                        onChange={(event) =>
                          updateFieldAt(index, { label: event.target.value })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => removeFieldAt(index)}
                        className="rounded-md border border-border p-2 text-text-muted hover:text-text"
                        aria-label="Remove field"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {field.type === "custom" ? (
                      <div className="space-y-3">
                        <label className="block text-xs text-text-muted">
                          Custom field key
                          <input
                            className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text"
                            value={field.key || ""}
                            onChange={(event) =>
                              updateFieldAt(index, { key: event.target.value })
                            }
                            placeholder="company"
                          />
                        </label>
                        <label className="block text-xs text-text-muted">
                          Placeholder
                          <input
                            className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text"
                            value={field.placeholder || ""}
                            onChange={(event) =>
                              updateFieldAt(index, {
                                placeholder: event.target.value,
                              })
                            }
                            placeholder="Your company"
                          />
                        </label>
                      </div>
                    ) : null}

                    {field.type === "tags" ? (
                      <div className="space-y-3">
                        <label className="block text-xs text-text-muted">
                          Selection style
                          <select
                            className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text"
                            value={field.selection || "multi"}
                            onChange={(event) => {
                              const selection = event.target.value as
                                "single" | "multi";
                              const nextTags =
                                selection === "single"
                                  ? (field.tagIds?.slice(0, 1) ?? [])
                                  : field.tagIds;
                              const nextOptions = tagOptions.filter((tag) =>
                                nextTags?.includes(tag.id),
                              );
                              updateFieldAt(index, {
                                selection,
                                tagIds: nextTags,
                                tagOptions: nextOptions,
                              });
                            }}
                          >
                            <option value="single">Single select</option>
                            <option value="multi">Multi select</option>
                          </select>
                        </label>
                        {tagOptions.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-border bg-surface-muted px-3 py-2 text-xs text-text-muted">
                            Create tags to populate this field.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="text-xs text-text-muted">
                              Tags shown
                            </div>
                            <div className="grid gap-2">
                              {tagOptions.map((tag) => {
                                const selected =
                                  field.tagIds?.includes(tag.id) ?? false;
                                return (
                                  <label
                                    key={tag.id}
                                    className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2 text-xs text-text"
                                  >
                                    <span>{tag.name}</span>
                                    <input
                                      type="checkbox"
                                      checked={selected}
                                      onChange={() => {
                                        const currentTags = field.tagIds ?? [];
                                        let nextTags = currentTags;
                                        if (field.selection === "single") {
                                          nextTags = selected ? [] : [tag.id];
                                        } else if (selected) {
                                          nextTags = currentTags.filter(
                                            (id) => id !== tag.id,
                                          );
                                        } else {
                                          nextTags = [...currentTags, tag.id];
                                        }
                                        const nextOptions = tagOptions.filter(
                                          (item) => nextTags.includes(item.id),
                                        );
                                        updateFieldAt(index, {
                                          tagIds: nextTags,
                                          tagOptions: nextOptions,
                                        });
                                      }}
                                    />
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
