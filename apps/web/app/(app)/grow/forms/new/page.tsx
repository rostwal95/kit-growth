"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import DisplayFormatTile from "@/components/grow/wizard/DisplayFormatTile";
import TemplateGrid, {
  type TemplateItem,
} from "@/components/grow/TemplateGrid";
import PageHeader from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { buildSampleBlockContent } from "@/lib/blockContent";
import {
  buildEditorDocument,
  deriveBlockContentFromDocument,
  extractBlockIdsFromDocument,
} from "@/lib/editorDocument";
import { toast } from "sonner";

const FORMATS = [
  { id: "inline", title: "Inline", description: "Embed in your content." },
  { id: "modal", title: "Modal", description: "Popup over the page." },
  {
    id: "slide-in",
    title: "Slide in",
    description: "Dock to the screen edge.",
  },
  {
    id: "sticky-bar",
    title: "Sticky bar",
    description: "Pinned to the top of the page.",
  },
];

export default function CreateFormPage() {
  const router = useRouter();
  const services = useMemo(() => createBrowserAppServices(), []);
  const [step, setStep] = useState<"format" | "template">("format");
  const [selectedFormat, setSelectedFormat] = useState(FORMATS[0]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const loadTemplates = async () => {
      setIsLoadingTemplates(true);
      try {
        const data = await services.templates.list({ type: "form" });
        if (!isMounted) return;
        const mapped = data.map((template) => ({
          id: template.id,
          name: template.name,
          category: template.category || "Inline",
          image: template.thumbnail_url,
        }));
        setTemplates(mapped);
      } catch {
        if (isMounted) {
          toast.error("Failed to load form templates");
        }
      } finally {
        if (isMounted) {
          setIsLoadingTemplates(false);
        }
      }
    };

    loadTemplates();
    return () => {
      isMounted = false;
    };
  }, [services.templates]);

  const filteredTemplates = useMemo(() => {
    const category = selectedFormat.title.toLowerCase();
    return templates.filter(
      (template) => template.category.toLowerCase() === category,
    );
  }, [selectedFormat.title, templates]);

  const handleFormatSelect = (format: (typeof FORMATS)[0]) => {
    setSelectedFormat(format);
    setStep("template");
  };

  const handleChoose = async (template: TemplateItem) => {
    setIsCreating(true);
    try {
      const templateRecord = await services.templates.get(String(template.id));
      let sampleContent = buildSampleBlockContent();
      if (services.runtime === "api") {
        try {
          const unsplash = await api.searchUnsplash({
            query: templateRecord.category || "workspace",
            per_page: 6,
          });
          sampleContent = buildSampleBlockContent(unsplash.results);
        } catch {
          // Keep fallback sample content if Unsplash is unavailable.
        }
      }
      const derivedContent = deriveBlockContentFromDocument(
        templateRecord.document,
        {
          templateName: templateRecord.name,
          fallback: sampleContent,
        },
      );
      const templateBlockIds = extractBlockIdsFromDocument(
        templateRecord.document,
      );
      const resolvedBlocks = templateBlockIds.length
        ? templateBlockIds
        : ["hero", "text", "form"];
      const document =
        templateRecord.document ??
        buildEditorDocument(resolvedBlocks, {
          title: templateRecord.name,
          blockContent: derivedContent,
        });
      const form = await services.growthContent.createForm({
        name: templateRecord.name,
        display_mode: selectedFormat.id,
        document,
        settings: {
          editor: {
            templateId: templateRecord.id,
            blocks: resolvedBlocks,
            content: derivedContent,
          },
        },
      });
      router.push(
        `/grow/forms/${form.id}/edit?template=${templateRecord.id}&format=${selectedFormat.id}`,
      );
    } catch {
      toast.error("Failed to create form from template");
    } finally {
      setIsCreating(false);
    }
  };

  const handlePreview = (template: TemplateItem) => {
    if (!template.image) {
      toast.error("Preview unavailable for this template");
      return;
    }
    window.open(template.image, "_blank");
  };

  if (step === "template") {
    return (
      <div className="space-y-8 pb-12">
        <PageHeader
          title="Choose a form template"
          subtitle={`${selectedFormat.title} forms · Start with a populated local template, then customize it in the editor.`}
          actions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStep("format")}
            >
              Change format
            </Button>
          }
        />

        <div className="max-w-6xl">
          {isLoadingTemplates ? (
            <div className="rounded-[10px] border border-dashed border-border bg-surface p-10 text-center text-sm text-text-muted">
              Loading templates…
            </div>
          ) : (
            <TemplateGrid
              templates={filteredTemplates}
              onChoose={handleChoose}
              onPreview={handlePreview}
            />
          )}
          {!isLoadingTemplates && filteredTemplates.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-border bg-surface p-10 text-center text-sm text-text-muted">
              No templates available for this format.
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <PageHeader
        title="Choose a form format"
        subtitle="Select how this signup form should appear. You can change the content and design in the next step."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FORMATS.map((format) => (
          <DisplayFormatTile
            key={format.id}
            title={format.title}
            description={format.description}
            selected={selectedFormat.id === format.id}
            onSelect={() => {
              if (isCreating) {
                return;
              }
              handleFormatSelect(format);
            }}
          />
        ))}
      </div>
    </div>
  );
}
