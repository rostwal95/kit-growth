"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

const isUuid = (value?: string) =>
  Boolean(
    value &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    ),
  );

export default function FormEditorShell({
  draftId,
  templateId,
  displayMode: displayModeProp,
}: FormEditorShellProps) {
  const router = useRouter();
  const services = useMemo(() => createBrowserAppServices(), []);
  const [formName, setFormName] = useState("Newsletter popup");
  const [loadingDraft, setLoadingDraft] = useState(false);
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
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    if (!draftId) {
      return;
    }
    let active = true;
    const applyTemplate = async () => {
      if (!templateId) {
        return;
      }
      try {
        const template = await services.templates.get(templateId);
        if (!active) {
          return;
        }
        if (template.name) {
          setFormName(template.name);
        }
        const templateBlocks = extractBlockIdsFromDocument(template.document);
        if (templateBlocks.length) {
          setCanvasBlockIds(templateBlocks);
          setSelectedBlockId(templateBlocks[0] ?? null);
        }
      } catch {
        // Ignore template fetch errors; fall back to defaults.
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
          setFormName(draft.name);
        }
        if (draft.blocks?.length) {
          setCanvasBlockIds(draft.blocks);
        }
        if (draft.settings) {
          setSettings(mergePageSettings(draft.settings));
        }
        return true;
      } catch {
        await applyTemplate();
        return false;
      }
    };

    const loadBackendForm = async () => {
      if (services.runtime !== "demo" && !isUuid(draftId)) {
        return false;
      }
      try {
        const form = await services.growthContent.getForm(draftId);
        if (!active) {
          return true;
        }
        setFormId(form.id);
        setFormName(form.name);
        if (form.display_mode) {
          setDisplayMode(normalizeDisplayMode(form.display_mode));
        }
        setSettings(mergePageSettings(form.settings as PageSettings));
        const storedBlocks = (form.settings as PageSettings | undefined)?.editor
          ?.blocks;
        const documentBlocks = extractBlockIdsFromDocument(form.document);
        const nextBlocks = storedBlocks?.length ? storedBlocks : documentBlocks;
        if (nextBlocks.length) {
          setCanvasBlockIds(nextBlocks);
          setSelectedBlockId(nextBlocks[0] ?? null);
        }
        return true;
      } catch {
        return false;
      }
    };

    const load = async () => {
      setLoadingDraft(true);
      const loadedFromBackend = await loadBackendForm();
      if (!loadedFromBackend) {
        setFormId(null);
        await loadDraft();
      }
      if (active) {
        setLoadingDraft(false);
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
        if (template.name) {
          setFormName(template.name);
        }
        const templateBlocks = extractBlockIdsFromDocument(template.document);
        if (templateBlocks.length) {
          setCanvasBlockIds(templateBlocks);
          setSelectedBlockId(templateBlocks[0] ?? null);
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

  const saveBackend = async () => {
    if (!formId) {
      return;
    }
    setIsSaving(true);
    try {
      await services.growthContent.updateForm(formId, buildPayload());
      toast.success("Form saved");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = () => {
    if (formId) {
      saveBackend();
      return;
    }
    if (!draftId) {
      return;
    }
    fetch(`/api/drafts/${draftId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formName,
        blocks: canvasBlockIds,
        settings,
      }),
    }).catch(() => {});
  };

  const handlePreview = () => {
    if (typeof window === "undefined") {
      return;
    }
    const previewId = formId || (draftId && isUuid(draftId) ? draftId : null);
    if (!previewId) {
      toast.error("Save the form to enable preview.");
      return;
    }
    const url = `${window.location.origin}/forms/${previewId}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handlePublish = async () => {
    const payload = buildPayload();

    let targetId = formId;
    if (targetId) {
      try {
        await services.growthContent.updateForm(targetId, payload);
      } catch {
        const created = await services.growthContent.createForm(payload);
        targetId = created.id;
        setFormId(created.id);
      }
    } else {
      const created = await services.growthContent.createForm(payload);
      targetId = created.id;
      setFormId(created.id);
    }

    await services.growthContent.publishForm(targetId);
    return {};
  };

  const handleUnpublish = async () => {
    if (!formId) {
      throw new Error("Form is not published yet.");
    }
    await services.growthContent.unpublishForm(formId);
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

  useEffect(() => {
    if (!draftId || formId) {
      return;
    }
    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }
    saveTimeout.current = setTimeout(() => {
      fetch(`/api/drafts/${draftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName,
          blocks: canvasBlockIds,
          settings,
        }),
      }).catch(() => {});
    }, 500);
    return () => {
      if (saveTimeout.current) {
        clearTimeout(saveTimeout.current);
      }
    };
  }, [draftId, formId, formName, canvasBlockIds, settings]);

  const shareUrl = useMemo(() => {
    if (!formId || typeof window === "undefined") {
      return null;
    }
    return `${window.location.origin}/forms/${formId}`;
  }, [formId]);

  const embedCode = useMemo(() => {
    if (!shareUrl) {
      return null;
    }
    return `<iframe src="${shareUrl}" width="100%" height="560" style="border:0;" loading="lazy"></iframe>`;
  }, [shareUrl]);

  return (
    <div className="space-y-6">
      <EditorTopBar
        eyebrow="Grow · Forms"
        pageName={loadingDraft ? "Loading draft..." : formName}
        onNameChange={setFormName}
        reportsTitle="Form performance"
        reportsContext={{ type: "form", id: formId }}
        onBack={() => router.back()}
        onSave={handleSave}
        onPreview={handlePreview}
        isSaving={isSaving}
        settings={settings}
        settingsTitle="Form Settings"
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
