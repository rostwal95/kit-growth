"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { Template } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";
import TemplateArtwork from "@/components/grow/TemplateArtwork";

export default function TemplatePickerStep() {
  const router = useRouter();
  const services = useMemo(() => createBrowserAppServices(), []);
  const [isCreating, setIsCreating] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const searchParams = useSearchParams();
  const selectedTemplate = searchParams.get("template");
  const selectedType = searchParams.get("type");
  const templateType = selectedType === "form" ? "form" : "landing_page";

  useEffect(() => {
    let isMounted = true;
    const loadTemplates = async () => {
      setIsLoading(true);
      try {
        const data = await services.templates.list({ type: templateType });
        if (!isMounted) return;
        setTemplates(data);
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
  }, [services.templates, templateType]);

  const visibleTemplates = useMemo(() => templates, [templates]);

  const selectedTemplateMatch = visibleTemplates.find(
    (template) => template.id === selectedTemplate,
  );

  const handleContinue = async () => {
    if (!selectedTemplateMatch) {
      return;
    }
    setIsCreating(true);
    try {
      if (templateType === "form") {
        const form = await services.growthContent.createForm({
          name: selectedTemplateMatch.name,
          display_mode: "inline",
          document: selectedTemplateMatch.document ?? {
            type: "doc",
            content: [],
          },
          settings: {
            editor: {
              templateId: selectedTemplateMatch.id,
            },
          },
        });
        router.push(
          `/grow/forms/${form.id}/edit?template=${selectedTemplateMatch.id}`,
        );
      } else {
        const page = await services.growthContent.createLandingPage({
          name: selectedTemplateMatch.name,
          document: selectedTemplateMatch.document ?? {
            type: "doc",
            content: [],
          },
          thank_you_document: { type: "doc", content: [] },
          settings: {
            editor: {
              templateId: selectedTemplateMatch.id,
            },
          },
        });
        router.push(
          `/grow/landing-pages/${page.id}/edit?template=${selectedTemplateMatch.id}`,
        );
      }
    } catch {
      toast.error("Failed to create draft");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm text-text-muted">Pick a template</div>
          <div className="mt-1 text-xs text-text-muted">
            Choose a starting point, then customize in the editor.
          </div>
        </div>
        <Button
          size="sm"
          disabled={!selectedTemplateMatch || isCreating || isLoading}
          onClick={handleContinue}
        >
          {isCreating ? "Creating draft..." : "Continue to editor"}
        </Button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          <div className="col-span-full rounded-2xl border border-dashed border-border bg-surface-muted p-6 text-sm text-text-muted">
            Loading templates...
          </div>
        ) : (
          visibleTemplates.map((template) => {
            const isSelected = template.id === selectedTemplate;
            const params = new URLSearchParams();
            params.set("type", templateType === "form" ? "form" : "landing");
            params.set("template", template.id);
            return (
              <Link
                key={template.id}
                href={`/grow/landing-pages/new?${params.toString()}`}
                className={`rounded-2xl border p-4 text-sm transition ${
                  isSelected
                    ? "border-text bg-surface"
                    : "border-border bg-surface-muted hover:border-text"
                }`}
              >
                <div className="relative mb-3 h-24 overflow-hidden rounded-md border border-border bg-surface">
                  <TemplateArtwork
                    name={template.name}
                    image={template.thumbnail_url}
                    document={template.document}
                  />
                </div>
                <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
                  {template.type}
                </div>
                <div className="mt-2 font-medium">{template.name}</div>
                <div className="mt-2 text-xs text-text-muted">
                  {isSelected ? "Selected" : "Click to select"}
                </div>
              </Link>
            );
          })
        )}
      </div>
    </Card>
  );
}
