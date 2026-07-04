"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import PageHeader from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/button";
import EmptyState from "@/components/states/EmptyState";
import type { Template } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { editorBlocks } from "@/components/editor/blocks";
import { extractBlockIdsFromDocument } from "@/lib/editorDocument";

const blockLabelById = new Map(
  editorBlocks.map((block) => [block.id, block.label]),
);

export default function TemplatePreviewPage() {
  const { id } = useParams<{ id: string }>();
  const repository = useMemo(() => createBrowserAppServices().templates, []);
  const [template, setTemplate] = useState<Template | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const loadTemplate = async () => {
      if (!id) return;
      setIsLoading(true);
      try {
        const data = await repository.get(id);
        if (!isMounted) return;
        setTemplate(data);
      } catch {
        if (!isMounted) return;
        setTemplate(null);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };
    loadTemplate();
    return () => {
      isMounted = false;
    };
  }, [id, repository]);

  if (!isLoading && !template) {
    return (
      <EmptyState
        eyebrow="Template preview"
        title="Template not found"
        body="Try another template from the library."
        primaryLabel="Back to templates"
        primaryHref="/grow/templates"
      />
    );
  }

  if (isLoading || !template) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface-muted p-10 text-center text-sm text-text-muted">
        Loading template preview...
      </div>
    );
  }

  const typeParam = template.type === "form" ? "form" : "landing";
  const chooseHref = `/grow/landing-pages/new?type=${typeParam}&template=${template.id}`;
  const blockIds = extractBlockIdsFromDocument(template.document);
  const blockLabels = blockIds.map(
    (blockId) => blockLabelById.get(blockId) ?? blockId,
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title={template.name}
        subtitle={`${template.type.replace("_", " ")}${template.category ? ` · ${template.category}` : ""}`}
        actions={
          <Link href={chooseHref}>
            <Button size="sm">Choose template</Button>
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-surface-muted p-8">
            {template.thumbnail_url ? (
              <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-border">
                <Image
                  src={template.thumbnail_url}
                  alt={`${template.name} preview`}
                  fill
                  sizes="(min-width: 1024px) 66vw, 100vw"
                  className="object-cover"
                  unoptimized
                />
              </div>
            ) : (
              <div className="flex h-72 items-center justify-center rounded-2xl border border-dashed border-border bg-surface text-sm text-text-muted">
                No preview image available.
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-border bg-surface p-6 text-sm">
            <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
              Page structure
            </div>
            <div className="mt-4 space-y-3">
              {blockLabels.length ? (
                blockLabels.map((block) => (
                  <div
                    key={block}
                    className="rounded-2xl border border-border bg-surface-muted p-4"
                  >
                    <div className="text-xs font-semibold uppercase tracking-[0.2em] text-text-muted">
                      {block}
                    </div>
                    <div className="mt-3 h-16 rounded-xl border border-dashed border-border bg-surface" />
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-border bg-surface-muted p-4 text-xs text-text-muted">
                  No structured blocks found in this template.
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 text-sm">
          <div>
            <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
              Template details
            </div>
            <div className="mt-3 text-sm text-text-muted">
              Category: {template.category || "Uncategorized"}
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-surface-muted p-4">
            <div className="text-xs text-text-muted">Includes</div>
            <ul className="mt-3 space-y-2 text-xs text-text-muted">
              <li>{blockLabels.length || 0} structured blocks</li>
              <li>Editable document for customization</li>
              <li>Template-driven layout</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
