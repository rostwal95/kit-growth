"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Form, LandingPage } from "@/lib/api";
import { mergePageSettings, type PageSettings } from "@/lib/draftStore";
import { extractBlockIdsFromDocument } from "@/lib/editorDocument";
import { createBrowserAppServices } from "@/lib/services/browser";
import LandingPagePreview from "@/components/editor/LandingPagePreview";
import PublicForm from "@/components/forms/PublicForm";
import EmptyState from "@/components/states/EmptyState";

type CaptureResult =
  { kind: "form"; record: Form } | { kind: "landing"; record: LandingPage };

export default function SavedCapturePreview({
  id,
  kind,
  published,
}: {
  id: string;
  kind: CaptureResult["kind"];
  published: boolean;
}) {
  const [capture, setCapture] = useState<CaptureResult | "unavailable" | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    const services = createBrowserAppServices();
    const repository = services.growthContent;
    async function load() {
      try {
        const result: CaptureResult =
          kind === "form"
            ? { kind, record: await repository.getForm(id) }
            : { kind, record: await repository.getLandingPage(id) };
        const canShow =
          !published ||
          (services.runtime === "demo" && result.record.status === "published");
        if (active) setCapture(canShow ? result : "unavailable");
      } catch {
        if (active) setCapture("unavailable");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id, kind, published]);

  const captureList = kind === "form" ? "/grow/forms" : "/grow/landing-pages";
  if (!capture) return <p role="status">Loading preview…</p>;
  if (capture === "unavailable") {
    return (
      <EmptyState
        title="Preview unavailable"
        body={
          published
            ? "Publish this capture in this browser before opening its preview."
            : "Save the draft in your workspace before opening its preview."
        }
        primaryLabel={
          kind === "form" ? "Back to forms" : "Back to landing pages"
        }
        primaryHref={captureList}
      />
    );
  }

  const { record } = capture;
  const settings = mergePageSettings(record.settings as Partial<PageSettings>);
  const documentBlocks = extractBlockIdsFromDocument(record.document);
  const blockIds =
    settings.editor?.blocks ??
    (documentBlocks.length ? documentBlocks : ["hero", "text", "form"]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">
          {published
            ? "Browser-local published preview"
            : "Saved draft preview"}
        </h1>
        {published && (
          <p className="text-sm text-text-muted">
            Use a fictional address. Test signups stay in this browser.
          </p>
        )}
        <Link
          className="text-sm font-medium text-brand hover:underline"
          href={`${captureList}/${encodeURIComponent(id)}/edit`}
        >
          Back to editor
        </Link>
      </div>
      {capture.kind === "form" ? (
        <div className="mx-auto max-w-xl space-y-4">
          <h2 className="text-lg font-semibold">{record.name}</h2>
          <PublicForm
            form={capture.record}
            settings={settings}
            readOnly={!published}
          />
        </div>
      ) : (
        <LandingPagePreview
          name={record.name}
          blockIds={blockIds}
          settings={settings}
          mode={published ? "public" : "preview"}
          landingPageId={published ? record.id : undefined}
        />
      )}
    </div>
  );
}
