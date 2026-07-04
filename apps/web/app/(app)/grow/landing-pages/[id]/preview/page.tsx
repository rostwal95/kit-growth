"use client";

import { Suspense, use, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import EmptyState from "@/components/states/EmptyState";
import LandingPagePreview from "@/components/editor/LandingPagePreview";
import { createBrowserAppServices } from "@/lib/services/browser";
import { extractBlockIdsFromDocument } from "@/lib/editorDocument";
import { mergePageSettings, type PageSettings } from "@/lib/draftStore";
import { canvasBlockIds } from "@/components/editor/blocks";

type PreviewPageProps = {
  params: Promise<{
    id: string;
  }>;
};

type PreviewData = {
  name: string;
  blockIds: string[];
  settings: PageSettings;
};

const isUuid = (value?: string) =>
  Boolean(
    value &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    ),
  );

function LandingPagePreviewContent({ params }: PreviewPageProps) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const services = useMemo(() => createBrowserAppServices(), []);
  const preferDraft = searchParams.get("draft") === "1";
  const [data, setData] = useState<PreviewData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let active = true;
    const loadDraft = async () => {
      const response = await fetch(`/api/drafts/${id}`);
      if (!response.ok) {
        throw new Error("draft_not_found");
      }
      const draft = (await response.json()) as {
        name?: string;
        blocks?: string[];
        settings?: PageSettings;
      };
      if (!active) return;
      const settings = mergePageSettings(draft.settings);
      const storedBlocks = settings.editor?.blocks ?? [];
      const blockIds = draft.blocks?.length
        ? draft.blocks
        : storedBlocks.length
          ? storedBlocks
          : canvasBlockIds;
      setData({
        name: draft.name || "Landing page",
        blockIds,
        settings,
      });
      return true;
    };

    const loadBackend = async () => {
      const page = await services.growthContent.getLandingPage(id);
      if (!active) return false;
      const settings = mergePageSettings(
        page.settings as PageSettings | undefined,
      );
      const storedBlocks = settings.editor?.blocks ?? [];
      const documentBlocks = extractBlockIdsFromDocument(page.document);
      const blockIds =
        (storedBlocks.length ? storedBlocks : documentBlocks) || [];
      setData({
        name: page.name,
        blockIds: blockIds.length ? blockIds : canvasBlockIds,
        settings,
      });
      return true;
    };

    const load = async () => {
      setIsLoading(true);
      setHasError(false);
      try {
        if (preferDraft) {
          try {
            const loaded = await loadDraft();
            if (loaded) {
              setIsLoading(false);
              return;
            }
          } catch {
            // fall through to backend
          }
        }
        if (services.runtime === "demo" || isUuid(id)) {
          const loaded = await loadBackend();
          if (loaded) {
            setIsLoading(false);
            return;
          }
        }
      } catch {
        // fallback to draft
      }

      try {
        const loaded = await loadDraft();
        if (!loaded) {
          throw new Error("draft_not_found");
        }
      } catch {
        if (active) {
          setHasError(true);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [id, preferDraft, services]);

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-text-muted">
        Loading preview...
      </div>
    );
  }

  if (hasError || !data) {
    return (
      <EmptyState
        eyebrow="Landing page preview"
        title="Preview not available"
        body="We couldn't load this landing page. Try saving it and previewing again."
        primaryLabel="Back to landing pages"
        primaryHref="/grow/landing-pages"
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
        Preview
      </div>
      <LandingPagePreview
        name={data.name}
        blockIds={data.blockIds}
        settings={data.settings}
      />
    </div>
  );
}

export default function LandingPagePreviewPage(props: PreviewPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border bg-surface p-10 text-center text-sm text-text-muted">
          Loading preview...
        </div>
      }
    >
      <LandingPagePreviewContent {...props} />
    </Suspense>
  );
}
