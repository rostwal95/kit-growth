"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import EditorTopBar from "@/components/editor/EditorTopBar";
import EditorCanvas from "@/components/editor/EditorCanvas";
import ContextSidebar from "@/components/editor/RightSidebar/ContextSidebar";
import EditorBlockPalette from "@/components/editor/EditorBlockPalette";
import { editorBlocks } from "@/components/editor/blocks";
import type { EditorBlock } from "@/components/editor/blocks";
import { api, type Tag } from "@/lib/api";
import {
  buildSampleBlockContent,
  isBlockContentEmpty,
  mergeBlockContent,
} from "@/lib/blockContent";
import {
  buildEditorDocument,
  extractBlockIdsFromDocument,
} from "@/lib/editorDocument";
import { defaultSettings, mergePageSettings } from "@/lib/draftStore";
import type { BlockContent, Draft, PageSettings } from "@/lib/draftStore";
import { toast } from "sonner";
import { createBrowserAppServices } from "@/lib/services/browser";

type LandingPageEditorShellProps = {
  draftId?: string;
  templateId?: string;
};

const isUuid = (value?: string) =>
  Boolean(
    value &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    ),
  );

export default function LandingPageEditorShell({
  draftId,
  templateId,
}: LandingPageEditorShellProps) {
  const router = useRouter();
  const services = useMemo(() => createBrowserAppServices(), []);
  const [pageName, setPageName] = useState("Spring mini-course");
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [settings, setSettings] = useState<PageSettings>(defaultSettings);
  const [pageSlug, setPageSlug] = useState<string | null>(null);
  const [availableTags, setAvailableTags] = useState<Tag[]>([]);
  const [pages, setPages] = useState<string[]>(["Landing page"]);
  const [activeTab, setActiveTab] = useState<string>("Landing page");
  const [landingPageBlockIds, setLandingPageBlockIds] = useState<string[]>([
    "hero",
    "text",
    "features",
    "image",
    "gallery",
    "testimonials",
    "form",
  ]);
  const [thankYouPageBlockIds, setThankYouPageBlockIds] = useState<string[]>([
    "text",
  ]);

  const canvasBlockIds =
    activeTab === "Landing page" ? landingPageBlockIds : thankYouPageBlockIds;
  const isThankYou = activeTab === "Thank you page";
  const editorContent = isThankYou
    ? (settings.editor?.thankYouContent ?? {})
    : (settings.editor?.content ?? {});
  const pageStyles = settings.styles ?? defaultSettings.styles;

  const setCanvasBlockIds = (
    value: string[] | ((prev: string[]) => string[]),
  ) => {
    const nextIds = typeof value === "function" ? value(canvasBlockIds) : value;
    if (activeTab === "Landing page") {
      setLandingPageBlockIds(nextIds);
    } else {
      setThankYouPageBlockIds(nextIds);
    }
  };

  const updateBlockContent = (
    blockId: keyof BlockContent,
    updates: Record<string, unknown>,
  ) => {
    setSettings((prev) => {
      const prevEditor = prev.editor ?? {};
      const key = isThankYou ? "thankYouContent" : "content";
      const prevContent =
        (prevEditor as Record<string, BlockContent | undefined>)[key] ?? {};
      const nextBlock = {
        ...(prevContent as Record<string, Record<string, unknown>>)[blockId],
        ...updates,
      };
      return {
        ...prev,
        editor: {
          ...prevEditor,
          [key]: {
            ...prevContent,
            [blockId]: nextBlock,
          },
        },
      } as PageSettings;
    });
  };

  const updateFormContent = (updates: Partial<BlockContent["form"]>) => {
    updateBlockContent("form", updates as Record<string, unknown>);
  };

  const updateStyles = (nextStyles: PageSettings["styles"]) => {
    setSettings((prev) => ({
      ...prev,
      styles: nextStyles,
    }));
  };

  const updateGallery = (
    updates: Partial<NonNullable<BlockContent["gallery"]>>,
  ) => {
    updateBlockContent("gallery", updates as Record<string, unknown>);
  };

  useEffect(() => {
    if (services.runtime === "demo") {
      return;
    }
    let active = true;
    api
      .getTags()
      .then((data) => {
        if (!active) return;
        setAvailableTags(data);
      })
      .catch(() => {
        if (active) {
          setAvailableTags([]);
        }
      });
    return () => {
      active = false;
    };
  }, [services.runtime]);

  const handleAddPage = () => {
    if (!pages.includes("Thank you page")) {
      setPages((prev) => [...prev, "Thank you page"]);
      setActiveTab("Thank you page");
    }
  };
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [pulseBlockId, setPulseBlockId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seededContentRef = useRef(false);
  const [landingPageId, setLandingPageId] = useState<string | null>(null);

  const blockMap = useMemo(
    () =>
      editorBlocks.reduce<Record<string, EditorBlock>>((acc, block) => {
        acc[block.id] = block;
        return acc;
      }, {}),
    [],
  );
  const canvasBlocks = canvasBlockIds
    .map((id) => blockMap[id])
    .filter((block): block is EditorBlock => Boolean(block));
  const availableBlocks = editorBlocks.filter(
    (block) => !canvasBlockIds.includes(block.id),
  );
  const selectedBlock = selectedBlockId ? blockMap[selectedBlockId] : null;
  const activePanel = selectedBlock?.panel ?? "global";
  const selectedLabel = selectedBlock?.label ?? "Page background";

  useEffect(() => {
    if (!draftId) {
      return;
    }
    let active = true;

    // If creating a new draft from a template
    if (draftId === "draft" && templateId) {
      const loadTemplate = async () => {
        try {
          const template = await services.templates.get(templateId);
          if (!active) return;
          setPageName(template.name);
          const templateBlocks = extractBlockIdsFromDocument(template.document);
          if (templateBlocks.length) {
            setLandingPageBlockIds(templateBlocks);
          }
          setDraftLoaded(true);
        } catch {
          setDraftLoaded(true);
        }
      };
      loadTemplate();
      return;
    }

    const applyTemplate = async () => {
      if (!templateId) {
        return;
      }
      try {
        const template = await services.templates.get(templateId);
        if (!active) {
          return;
        }
        setPageName(template.name);
        const templateBlocks = extractBlockIdsFromDocument(template.document);
        if (templateBlocks.length) {
          setLandingPageBlockIds(templateBlocks);
        }
      } catch {
        // Ignore template fetch errors.
      }
    };

    const loadDraft = async () => {
      try {
        const response = await fetch(`/api/drafts/${draftId}`);
        if (!response.ok) {
          await applyTemplate();
          return false;
        }
        const draft = (await response.json()) as Draft;
        if (!active) {
          return true;
        }
        if (draft.name) {
          setPageName(draft.name);
        }
        if (draft.blocks?.length) {
          setLandingPageBlockIds(draft.blocks);
        }
        if (draft.settings) {
          setSettings(mergePageSettings(draft.settings));
        } else {
          setSettings(defaultSettings);
        }
        return true;
      } catch {
        await applyTemplate();
        return false;
      }
    };

    const loadBackendPage = async () => {
      if (services.runtime !== "demo" && !isUuid(draftId)) {
        return false;
      }
      try {
        const page = await services.growthContent.getLandingPage(draftId);
        if (!active) {
          return true;
        }
        setLandingPageId(page.id);
        setPageName(page.name);
        setPageSlug(page.slug ?? null);
        setSettings(mergePageSettings(page.settings as PageSettings));
        const editorSettings = (page.settings as PageSettings | undefined)
          ?.editor;
        const landingBlocks = editorSettings?.blocks?.length
          ? editorSettings.blocks
          : extractBlockIdsFromDocument(page.document);
        const thankYouBlocks = editorSettings?.thankYouBlocks?.length
          ? editorSettings.thankYouBlocks
          : extractBlockIdsFromDocument(page.thank_you_document);

        if (landingBlocks.length) {
          setLandingPageBlockIds(landingBlocks);
          setSelectedBlockId(landingBlocks[0] ?? null);
        }
        if (thankYouBlocks.length) {
          setThankYouPageBlockIds(thankYouBlocks);
        }
        if (thankYouBlocks.length) {
          setPages(["Landing page", "Thank you page"]);
          setActiveTab("Landing page");
        }
        return true;
      } catch {
        return false;
      }
    };

    const load = async () => {
      setLoadingDraft(true);
      const loadedFromBackend = await loadBackendPage();
      if (!loadedFromBackend) {
        setLandingPageId(null);
        await loadDraft();
      }
      if (active) {
        setLoadingDraft(false);
        setDraftLoaded(true);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [draftId, services, templateId]);

  useEffect(() => {
    seededContentRef.current = false;
  }, [draftId, templateId]);

  useEffect(() => {
    if (draftId || !templateId) {
      return;
    }
    let active = true;
    const loadTemplate = async () => {
      try {
        const template = await services.templates.get(templateId);
        if (!active) return;
        setPageName(template.name);
        const templateBlocks = extractBlockIdsFromDocument(template.document);
        if (templateBlocks.length) {
          setLandingPageBlockIds(templateBlocks);
        }
      } catch {
        // Ignore template fetch errors.
      }
    };
    loadTemplate();
    return () => {
      active = false;
    };
  }, [draftId, services.templates, templateId]);

  useEffect(() => {
    if (
      seededContentRef.current ||
      !draftLoaded ||
      activeTab !== "Landing page"
    ) {
      return;
    }
    const existingContent = settings.editor?.content;
    if (!isBlockContentEmpty(existingContent)) {
      return;
    }

    seededContentRef.current = true;

    const seedContent = async () => {
      let sample = buildSampleBlockContent([]);
      if (services.runtime === "api") {
        try {
          const search = await api.searchUnsplash({
            query: "workspace",
            per_page: 6,
          });
          sample = buildSampleBlockContent(search.results);
        } catch (error) {
          console.warn("Failed to load sample images for landing page.", error);
        }
      }
      setSettings((prev) => {
        const prevEditor = prev.editor ?? {};
        return {
          ...prev,
          editor: {
            ...prevEditor,
            content: mergeBlockContent(sample, prevEditor.content),
          },
        };
      });
    };

    seedContent();
  }, [activeTab, draftLoaded, services.runtime, settings.editor?.content]);

  const handleAddBlock = (block: EditorBlock) => {
    setCanvasBlockIds((prev) =>
      prev.includes(block.id) ? prev : [...prev, block.id],
    );
    setSelectedBlockId(block.id);
  };

  const handleMoveBlock = (blockId: string, direction: "up" | "down") => {
    setCanvasBlockIds((prev) => {
      const index = prev.indexOf(blockId);
      if (index === -1) {
        return prev;
      }
      const nextIndex = direction === "up" ? index - 1 : index + 1;
      if (nextIndex < 0 || nextIndex >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [removed] = next.splice(index, 1);
      next.splice(nextIndex, 0, removed);
      return next;
    });
    setPulseBlockId(blockId);
    setTimeout(() => setPulseBlockId(null), 600);
  };

  const handleRemoveBlock = (blockId: string) => {
    setCanvasBlockIds((prev) => prev.filter((id) => id !== blockId));
    setSelectedBlockId((prev) => (prev === blockId ? null : prev));
  };

  const handleInsertBlock = (blockId: string, index: number) => {
    setCanvasBlockIds((prev) => {
      if (prev.includes(blockId)) {
        return prev;
      }
      const next = [...prev];
      next.splice(index, 0, blockId);
      return next;
    });
    setSelectedBlockId(blockId);
  };

  const buildPayload = () => {
    const landingContent = settings.editor?.content ?? {};
    const thankYouContent = settings.editor?.thankYouContent ?? {};
    const document = buildEditorDocument(landingPageBlockIds, {
      title: pageName,
      seoTitle: settings.seo.title,
      seoDescription: settings.seo.description,
      bodyText: settings.seo.description,
      successMessage: settings.general.successMessage,
      ctaLabel: settings.incentive.button.text,
      blockContent: landingContent,
    });
    const thankYouDocument = buildEditorDocument(thankYouPageBlockIds, {
      title: `${pageName} thank you`,
      bodyText: settings.general.successMessage,
      successMessage: settings.general.successMessage,
      blockContent: thankYouContent,
    });
    const nextSettings: PageSettings = {
      ...settings,
      editor: {
        ...(settings.editor ?? {}),
        blocks: landingPageBlockIds,
        thankYouBlocks: thankYouPageBlockIds,
        content: landingContent,
        thankYouContent: thankYouContent,
      },
    };

    return {
      name: pageName,
      document,
      thank_you_document: thankYouDocument,
      settings: nextSettings,
    };
  };

  const saveBackend = async () => {
    if (!landingPageId) {
      return false;
    }
    setIsSaving(true);
    try {
      await services.growthContent.updateLandingPage(
        landingPageId,
        buildPayload(),
      );
      toast.success("Landing page saved");
      return true;
    } catch (error) {
      console.error("Failed to save landing page", error);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const saveDraft = useCallback(async () => {
    if (!draftId || landingPageId) return;
    setIsSaving(true);
    try {
      await fetch(`/api/drafts/${draftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: pageName,
          blocks: canvasBlockIds,
          settings,
        }),
      });
    } catch (error) {
      console.error("Failed to save draft", error);
    } finally {
      setIsSaving(false);
    }
  }, [canvasBlockIds, draftId, landingPageId, pageName, settings]);

  const handleSave = () => {
    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }
    if (landingPageId) {
      saveBackend();
      return;
    }
    saveDraft();
  };

  const persistPreviewDraft = async (previewId: string) => {
    const payload = buildPayload();
    try {
      await fetch(`/api/drafts/${previewId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "landing",
          name: pageName,
          blocks: landingPageBlockIds,
          settings: payload.settings,
        }),
      });
    } catch (error) {
      console.error("Failed to save preview snapshot", error);
    }
  };

  const handlePreview = async () => {
    const fallbackSlug = settings.domain.pagePath?.trim() || null;
    const shareUrl = buildShareUrl(pageSlug || fallbackSlug);
    const localPreviewId =
      landingPageId || (draftId && isUuid(draftId) ? draftId : null);
    const localPreviewUrl = localPreviewId
      ? `${window.location.origin}/grow/landing-pages/${localPreviewId}/preview?draft=1`
      : null;
    const isLocalhost = ["localhost", "127.0.0.1"].includes(
      window.location.hostname,
    );
    const rawDomain = settings.domain.customDomain?.trim() || "";
    const domain = rawDomain.split(" ")[0] || "";
    const useLocalPreview =
      isLocalhost || domain === "" || domain === "ck.page";
    if (useLocalPreview && localPreviewId) {
      await persistPreviewDraft(localPreviewId);
    }
    const url = useLocalPreview
      ? localPreviewUrl || window.location.href
      : shareUrl || window.location.href;
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    if (!opened) {
      window.location.assign(url);
    }
  };

  const buildShareUrl = useCallback(
    (slug?: string | null) => {
      if (!slug) {
        return null;
      }
      const rawDomain = settings.domain.customDomain || "ck.page";
      const domain = rawDomain.split(" ")[0] || "ck.page";
      const base = domain.startsWith("http") ? domain : `https://${domain}`;
      return `${base.replace(/\/$/, "")}/${slug}`;
    },
    [settings.domain.customDomain],
  );

  const handlePublish = async () => {
    const payload = buildPayload();

    let targetId = landingPageId;
    if (targetId) {
      try {
        await services.growthContent.updateLandingPage(targetId, payload);
      } catch {
        const created = await services.growthContent.createLandingPage(payload);
        targetId = created.id;
        setLandingPageId(created.id);
      }
    } else {
      const created = await services.growthContent.createLandingPage(payload);
      targetId = created.id;
      setLandingPageId(created.id);
    }

    const published = await services.growthContent.publishLandingPage(targetId);
    setPageSlug(published.slug ?? null);
    return { shareUrl: buildShareUrl(published.slug) ?? undefined };
  };

  const handleUnpublish = async () => {
    if (!landingPageId) {
      throw new Error("Landing page is not published yet.");
    }
    await services.growthContent.unpublishLandingPage(landingPageId);
  };

  const shareUrl = useMemo(() => {
    const fallbackSlug = settings.domain.pagePath?.trim() || null;
    const slug = pageSlug || fallbackSlug;
    if (!slug) {
      return null;
    }
    if (typeof window !== "undefined") {
      const rawDomain = settings.domain.customDomain?.trim() || "";
      const domain = rawDomain.split(" ")[0] || "";
      const isLocalhost = ["localhost", "127.0.0.1"].includes(
        window.location.hostname,
      );
      if (isLocalhost || domain === "" || domain === "ck.page") {
        return `${window.location.origin}/p/${slug}`;
      }
    }
    return buildShareUrl(slug);
  }, [
    buildShareUrl,
    pageSlug,
    settings.domain.customDomain,
    settings.domain.pagePath,
  ]);

  const embedCode = useMemo(() => {
    if (!shareUrl) {
      return null;
    }
    return `<iframe src="${shareUrl}" width="100%" height="720" style="border:0;" loading="lazy"></iframe>`;
  }, [shareUrl]);

  useEffect(() => {
    if (!draftId || !draftLoaded || landingPageId) {
      return;
    }
    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }
    saveTimeout.current = setTimeout(() => {
      saveDraft();
    }, 2000); // Increased debounce for auto-save
    return () => {
      if (saveTimeout.current) {
        clearTimeout(saveTimeout.current);
      }
    };
  }, [draftId, draftLoaded, landingPageId, saveDraft]);

  return (
    <div className="space-y-6">
      <EditorTopBar
        eyebrow="Grow · Landing pages"
        pageName={loadingDraft ? "Loading draft..." : pageName}
        onNameChange={setPageName}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={pages}
        onAddPage={handleAddPage}
        reportsTitle="Landing page performance"
        reportsContext={{ type: "landing_page", id: landingPageId }}
        onSave={handleSave}
        onBack={() => router.back()}
        onPreview={handlePreview}
        isSaving={isSaving}
        settings={settings}
        settingsTitle="Landing Page Settings"
        onSettingsChange={setSettings}
        onPublish={handlePublish}
        onUnpublish={handleUnpublish}
        shareUrl={shareUrl}
        embedCode={embedCode}
      />

      <div className="grid gap-6 lg:grid-cols-[220px_1fr_320px]">
        <EditorBlockPalette
          selectedBlockId={selectedBlockId ?? undefined}
          activeBlockIds={canvasBlockIds}
          onAddBlock={handleAddBlock}
        />
        <EditorCanvas
          blocks={canvasBlocks}
          selectedBlockId={selectedBlockId}
          onSelectBlock={setSelectedBlockId}
          onMoveBlock={handleMoveBlock}
          onRemoveBlock={handleRemoveBlock}
          availableBlocks={availableBlocks}
          onInsertBlock={handleInsertBlock}
          pulseBlockId={pulseBlockId}
          activeTab={activeTab}
          blockContent={editorContent}
          onUpdateBlockContent={updateBlockContent}
          pageStyles={pageStyles}
          tags={availableTags}
        />
        <ContextSidebar
          mode={activePanel}
          selectionLabel={selectedLabel}
          styles={pageStyles}
          onStylesChange={updateStyles}
          gallery={editorContent.gallery}
          onGalleryChange={updateGallery}
          form={editorContent.form}
          onFormChange={updateFormContent}
          tags={availableTags}
        />
      </div>
    </div>
  );
}
