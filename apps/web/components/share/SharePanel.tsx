"use client";

import CopyField from "@/components/share/CopyField";

type SharePanelProps = {
  shareUrl?: string | null;
};

export default function SharePanel({ shareUrl }: SharePanelProps) {
  if (!shareUrl) {
    return (
      <div className="rounded-md border border-border bg-surface-muted px-4 py-6 text-sm text-text-muted">
        Publish to generate a share link.
      </div>
    );
  }

  return (
    <CopyField label="Share link" value={shareUrl} placeholder="https://..." />
  );
}
