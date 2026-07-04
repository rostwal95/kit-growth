"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import TemplateSidebar from "@/components/grow/TemplateSidebar";
import TemplateGrid, {
  type TemplateItem,
} from "@/components/grow/TemplateGrid";
import PageHeader from "@/components/shell/PageHeader";
import { api } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { buildSampleBlockContent } from "@/lib/blockContent";
import {
  buildEditorDocument,
  deriveBlockContentFromDocument,
  extractBlockIdsFromDocument,
} from "@/lib/editorDocument";
import { toast } from "sonner";

export default function GrowTemplatesPage() {
  const router = useRouter();
  const services = useMemo(() => createBrowserAppServices(), []);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    "All Templates",
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const loadTemplates = async () => {
      setIsLoading(true);
      try {
        const data = await services.templates.list({ type: "landing_page" });
        if (!isMounted) return;
        const mapped = data.map((template) => ({
          id: template.id,
          name: template.name,
          category: template.category || "Uncategorized",
          image: template.thumbnail_url,
        }));
        setTemplates(mapped);
      } catch {
        if (isMounted) {
          toast.error("Failed to load templates");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadTemplates();
    return () => {
      isMounted = false;
    };
  }, [services.templates]);

  const categories = useMemo(() => {
    const categorySet = new Set<string>();
    templates.forEach((template) => {
      if (template.category) {
        categorySet.add(template.category);
      }
    });
    return ["All Templates", ...Array.from(categorySet).sort()];
  }, [templates]);

  const toggleCategory = (category: string) => {
    if (category === "All Templates") {
      setSelectedCategories(["All Templates"]);
      return;
    }

    setSelectedCategories((prev) => {
      const newCategories = prev.filter((c) => c !== "All Templates");
      if (newCategories.includes(category)) {
        const filtered = newCategories.filter((c) => c !== category);
        return filtered.length === 0 ? ["All Templates"] : filtered;
      } else {
        return [...newCategories, category];
      }
    });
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
        : [
            "hero",
            "text",
            "features",
            "image",
            "gallery",
            "testimonials",
            "form",
          ];
      const document =
        templateRecord.document ??
        buildEditorDocument(resolvedBlocks, {
          title: templateRecord.name,
          blockContent: derivedContent,
        });
      const page = await services.growthContent.createLandingPage({
        name: templateRecord.name,
        document,
        thank_you_document: { type: "doc", content: [] },
        settings: {
          editor: {
            templateId: templateRecord.id,
            blocks: resolvedBlocks,
            content: derivedContent,
          },
        },
      });
      router.push(
        `/grow/landing-pages/${page.id}/edit?template=${templateRecord.id}`,
      );
    } catch {
      toast.error("Failed to create landing page");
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

  const filteredTemplates = selectedCategories.includes("All Templates")
    ? templates
    : templates.filter((t) => selectedCategories.includes(t.category));

  return (
    <div className="space-y-8 pb-12">
      <PageHeader
        title="Landing page templates"
        subtitle="Choose a browser-local starting point for your newsletter, guide, course, or launch."
      />

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <TemplateSidebar
          categories={categories}
          selectedCategories={selectedCategories}
          onToggleCategory={toggleCategory}
          title="Filter templates"
        />
        <div className="space-y-4">
          {isLoading ? (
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
          {isCreating ? (
            <div className="rounded-[10px] border border-brand/30 bg-brand-soft p-4 text-center text-sm text-primary">
              Creating landing page…
            </div>
          ) : null}
          {!isLoading && filteredTemplates.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-border bg-surface p-10 text-center text-sm text-text-muted">
              No templates available yet.
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
