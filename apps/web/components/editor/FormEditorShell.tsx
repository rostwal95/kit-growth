"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import EditorTopBar from "@/components/editor/EditorTopBar";
import PublicForm from "@/components/forms/PublicForm";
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

type FormEditorShellProps = {
  draftId?: string;
  templateId?: string;
  displayMode?: string;
};

const normalizeDisplayMode = (value?: string) => {
  if (!value) {
    return "inline";
  }
  return value
    .toString()
    .trim()
    .toLowerCase()
    .replace(/_/g, "-")
    .replace(/\s+/g, "-");
};

export default function FormEditorShell({
  draftId,
  templateId,
  displayMode: displayModeProp,
}: FormEditorShellProps) {
  const router = useRouter();
  const services = useMemo(() => createBrowserAppServices(), []);
  const [formName, setFormName] = useState("Newsletter popup");
  const [loadingDraft, setLoadingDraft] = useState(
    Boolean(draftId && draftId !== "draft"),
  );
  const [draftError, setDraftError] = useState(false);
  const [published, setPublished] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState<PageSettings>(defaultSettings);
  const [displayMode, setDisplayMode] = useState(() =>
    normalizeDisplayMode(displayModeProp),
  );
  const [formId, setFormId] = useState<string | null>(null);
  const [availableTags, setAvailableTags] = useState<Tag[]>([]);
  const [canvasBlockIds, setCanvasBlockIds] = useState<string[]>([
    "hero",
    "text",
    "form",
  ]);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>("form");
  const [pulseBlockId, setPulseBlockId] = useState<string | null>(null);
  const seededContentRef = useRef(false);
  const editorContent = settings.editor?.content ?? {};
  const pageStyles = settings.styles ?? defaultSettings.styles;

  const updateBlockContent = (
    blockId: keyof BlockContent,
    updates: Record<string, unknown>,
  ) => {
    setSettings((prev) => {
      const prevEditor = prev.editor ?? {};
      const prevContent = prevEditor.content ?? {};
      const nextBlock = {
        ...(prevContent as Record<string, Record<string, unknown>>)[blockId],
        ...updates,
      };
      return {
        ...prev,
        editor: {
          ...prevEditor,
          content: {
            ...prevContent,
            [blockId]: nextBlock,
          },
        },
      };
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

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (draftId && draftId !== "draft") {
          const form = await services.growthContent.getForm(draftId);
          if (!active) return;
          setFormId(form.id);
          setFormName(form.name);
          setDisplayMode(normalizeDisplayMode(form.display_mode));
          setPublished(form.status === "published");
          const mergedSettings = mergePageSettings(
            form.settings as PageSettings,
          );
          setSettings(mergedSettings);
          const blocks =
            mergedSettings.editor?.blocks ??
            extractBlockIdsFromDocument(form.document);
          if (blocks.length || mergedSettings.editor?.blocks) {
            setCanvasBlockIds(blocks);
            setSelectedBlockId(blocks[0] ?? null);
          }
        } else if (templateId) {
          const template = await services.templates.get(templateId);
          if (!active) return;
          setFormName(template.name);
          const blocks = extractBlockIdsFromDocument(template.document);
          if (blocks.length) setCanvasBlockIds(blocks);
        }
      } catch {
        if (active && draftId && draftId !== "draft") setDraftError(true);
      } finally {
        if (active) setLoadingDraft(false);
      }
    }

    seededContentRef.current = false;
    void load();
    return () => {
      active = false;
    };
  }, [draftId, services, templateId]);

  useEffect(() => {
    if (seededContentRef.current || loadingDraft) {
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
            per_page: 4,
          });
          sample = buildSampleBlockContent(search.results);
        } catch (error) {
          console.warn("Failed to load sample images for form.", error);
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
  }, [loadingDraft, services.runtime, settings.editor?.content]);

  const buildPayload = () => {
    const document = buildEditorDocument(canvasBlockIds, {
      title: formName,
      seoTitle: settings.seo.title,
      seoDescription: settings.seo.description,
      displayMode,
      bodyText: settings.seo.description,
      successMessage: settings.general.successMessage,
      ctaLabel: settings.incentive.button.text,
      blockContent: editorContent,
    });
    const nextSettings: PageSettings = {
      ...settings,
      editor: {
        ...(settings.editor ?? {}),
        blocks: canvasBlockIds,
        content: editorContent,
      },
    };
    return {
      name: formName,
      display_mode: displayMode || "inline",
      document,
      settings: nextSettings,
    };
  };

  const persistDraft = async () => {
    const payload = buildPayload();
    if (formId) return services.growthContent.updateForm(formId, payload);

    const created = await services.growthContent.createForm(payload);
    setFormId(created.id);
    return created;
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const form = await persistDraft();
      if (form.id !== draftId) router.replace(`/grow/forms/${form.id}/edit`);
      toast.success("Form saved");
    } catch {
      toast.error("Could not save the form");
    } finally {
      setIsSaving(false);
    }
  };

  const buildPublishedUrl = (id: string) => {
    const path =
      services.runtime === "demo"
        ? `/grow/forms/${encodeURIComponent(id)}/preview`
        : `/forms/${encodeURIComponent(id)}`;
    return typeof window !== "undefined"
      ? new URL(path, window.location.origin).href
      : path;
  };

  const handlePublish = async () => {
    const form = await persistDraft();
    await services.growthContent.publishForm(form.id);
    setPublished(true);
    if (form.id !== draftId) router.replace(`/grow/forms/${form.id}/edit`);
    return { shareUrl: buildPublishedUrl(form.id) };
  };

  const handleUnpublish = async () => {
    if (!formId) throw new Error("Form is not published yet.");
    await services.growthContent.unpublishForm(formId);
    setPublished(false);
  };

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

  const shareUrl = published && formId ? buildPublishedUrl(formId) : null;
  const embedCode =
    shareUrl && services.runtime === "api"
      ? `<iframe src="${shareUrl}" width="100%" height="560" style="border:0;" loading="lazy"></iframe>`
      : null;

  if (loadingDraft) return <p role="status">Loading form…</p>;
  if (draftError) {
    return (
      <EmptyState
        title="Form unavailable"
        body="This form could not be loaded in the current workspace."
        primaryLabel="Back to forms"
        primaryHref="/grow/forms"
      />
    );
  }

  return (
    <div className="space-y-6">
      <EditorTopBar
        eyebrow="Grow · Forms"
        pageName={formName}
        onNameChange={setFormName}
        reportsTitle="Form performance"
        reportsContext={{ type: "form", id: formId }}
        onBack={() => router.back()}
        onSave={handleSave}
        previewContent={
          <PublicForm
            form={{ id: formId ?? "draft", settings }}
            settings={settings}
            readOnly
          />
        }
        isSaving={isSaving}
        settings={settings}
        settingsTitle="Form Settings"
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
          form={editorContent.form}
          onFormChange={updateFormContent}
          tags={availableTags}
        />
      </div>
    </div>
  );
}
