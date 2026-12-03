"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import EditorTopBar from "@/components/editor/EditorTopBar";
import LandingPagePreview from "@/components/editor/LandingPagePreview";
import EmptyState from "@/components/states/EmptyState";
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
import type { BlockContent, PageSettings } from "@/lib/draftStore";
import { toast } from "sonner";
import { createBrowserAppServices } from "@/lib/services/browser";

type LandingPageEditorShellProps = {
  draftId?: string;
  templateId?: string;
};

export default function LandingPageEditorShell({
  draftId,
  templateId,
}: LandingPageEditorShellProps) {
  const router = useRouter();
  const services = useMemo(() => createBrowserAppServices(), []);
  const [pageName, setPageName] = useState("Spring mini-course");
  const [loadingDraft, setLoadingDraft] = useState(
    Boolean(draftId && draftId !== "draft"),
  );
  const [draftError, setDraftError] = useState(false);
  const [published, setPublished] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [settings, setSettings] = useState<PageSettings>(defaultSettings);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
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
    let active = true;
    async function load() {
      try {
        if (draftId && draftId !== "draft") {
          const page = await services.growthContent.getLandingPage(draftId);
          if (!active) return;
          setLandingPageId(page.id);
          setPageName(page.name);
          setPublicUrl(page.public_url ?? null);
          setPublished(page.status === "published");
          const mergedSettings = mergePageSettings(
            page.settings as PageSettings,
          );
          setSettings(mergedSettings);
          const landingBlocks =
            mergedSettings.editor?.blocks ??
            extractBlockIdsFromDocument(page.document);
          const thankYouBlocks =
            mergedSettings.editor?.thankYouBlocks ??
            extractBlockIdsFromDocument(page.thank_you_document);
          if (landingBlocks.length || mergedSettings.editor?.blocks) {
            setLandingPageBlockIds(landingBlocks);
            setSelectedBlockId(landingBlocks[0] ?? null);
          }
          if (thankYouBlocks.length) {
            setThankYouPageBlockIds(thankYouBlocks);
            setPages(["Landing page", "Thank you page"]);
          }
        } else if (templateId) {
          const template = await services.templates.get(templateId);
          if (!active) return;
          setPageName(template.name);
          const blocks = extractBlockIdsFromDocument(template.document);
          if (blocks.length) setLandingPageBlockIds(blocks);
        }
      } catch {
        if (active && draftId && draftId !== "draft") setDraftError(true);
      } finally {
        if (active) {
          setLoadingDraft(false);
          setDraftLoaded(true);
        }
      }
    }

    seededContentRef.current = false;
    void load();
    return () => {
      active = false;
    };
  }, [draftId, services, templateId]);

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

  const persistDraft = async () => {
    const payload = buildPayload();
    if (landingPageId)
      return services.growthContent.updateLandingPage(landingPageId, payload);

    const created = await services.growthContent.createLandingPage(payload);
    setLandingPageId(created.id);
    return created;
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const page = await persistDraft();
      if (page.id !== draftId)
        router.replace(`/grow/landing-pages/${page.id}/edit`);
      toast.success("Landing page saved");
    } catch {
      toast.error("Could not save the landing page");
    } finally {
      setIsSaving(false);
    }
  };

  const buildPublishedUrl = (id: string, publicPath?: string | null) => {
    const path =
      services.runtime === "demo"
        ? `/grow/landing-pages/${encodeURIComponent(id)}/preview?published=1`
        : publicPath;
    return path && typeof window !== "undefined"
      ? new URL(path, window.location.origin).href
      : path;
  };

  const handlePublish = async () => {
    const page = await persistDraft();
    const result = await services.growthContent.publishLandingPage(page.id);
    setPublicUrl(result.public_url ?? null);
    setPublished(true);
    if (page.id !== draftId)
      router.replace(`/grow/landing-pages/${page.id}/edit`);
    return {
      shareUrl: buildPublishedUrl(page.id, result.public_url) ?? undefined,
    };
  };

  const handleUnpublish = async () => {
    if (!landingPageId) throw new Error("Landing page is not published yet.");
    await services.growthContent.unpublishLandingPage(landingPageId);
    setPublished(false);
  };

  const shareUrl =
    published && landingPageId
      ? buildPublishedUrl(landingPageId, publicUrl)
      : null;
  const embedCode =
    shareUrl && services.runtime === "api"
      ? `<iframe src="${shareUrl}" width="100%" height="720" style="border:0;" loading="lazy"></iframe>`
      : null;

  if (loadingDraft) return <p role="status">Loading landing page…</p>;
  if (draftError) {
    return (
      <EmptyState
        title="Landing page unavailable"
        body="This landing page could not be loaded in the current workspace."
        primaryLabel="Back to landing pages"
        primaryHref="/grow/landing-pages"
      />
    );
  }

  return (
    <div className="space-y-6">
      <EditorTopBar
        eyebrow="Grow · Landing pages"
        pageName={pageName}
        onNameChange={setPageName}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={pages}
        onAddPage={handleAddPage}
        reportsTitle="Landing page performance"
        reportsContext={{ type: "landing_page", id: landingPageId }}
        onSave={handleSave}
        onBack={() => router.back()}
        previewContent={
          <LandingPagePreview
            name={pageName}
            blockIds={canvasBlockIds}
            settings={buildPayload().settings}
          />
        }
        isSaving={isSaving}
        settings={settings}
        settingsTitle="Landing Page Settings"
        onSettingsChange={setSettings}
        onPublish={handlePublish}
        onUnpublish={handleUnpublish}
        shareUrl={shareUrl}
        embedCode={embedCode}
        published={published}
        localPreview={services.runtime === "demo"}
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
