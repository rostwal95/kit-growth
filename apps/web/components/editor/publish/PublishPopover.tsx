"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type PublishResult = {
  shareUrl?: string;
};

type PublishPopoverProps = {
  onPublish?: () => Promise<PublishResult | void>;
  onUnpublish?: () => Promise<void>;
};

export default function PublishPopover({ onPublish, onUnpublish }: PublishPopoverProps) {
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const handlePublish = async () => {
    if (!onPublish || isPublishing) {
      return;
    }
    setIsPublishing(true);
    setError(null);
    try {
      const result = await onPublish();
      setIsPublished(true);
      setShareUrl(result?.shareUrl ?? null);
      toast.success("Published successfully");
    } catch (err) {
      setIsPublished(false);
      setError(err instanceof Error ? err.message : "Failed to publish");
      toast.error("Failed to publish");
    } finally {
      setIsPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (!onUnpublish || isPublishing) {
      return;
    }
    setIsPublishing(true);
    setError(null);
    try {
      await onUnpublish();
      setIsPublished(false);
      setShareUrl(null);
      toast.success("Unpublished successfully");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to unpublish");
      toast.error("Failed to unpublish");
    } finally {
      setIsPublishing(false);
    }
  };

  const triggerLabel = isPublished ? "Published" : "Publish";
  const actionLabel = isPublished
    ? isPublishing
      ? "Unpublishing..."
      : "Unpublish"
    : isPublishing
      ? "Publishing..."
      : "Publish now";
  const shareLabel = shareUrl ?? "Publish to generate a share link.";
  const canCopy = Boolean(shareUrl);

  const handleCopy = async () => {
    if (!shareUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied");
    } catch {
      toast.error("Failed to copy link");
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" disabled={!onPublish}>
          {triggerLabel}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4" align="end">
        <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
          Publish & share
        </div>
        <div className="mt-3 text-sm font-semibold text-text">Ready to publish?</div>
        <p className="mt-2 text-xs text-text-muted">
          Share your landing page once it is live.
        </p>
        <div className="mt-4">
          <Button
            size="sm"
            className="w-full"
            onClick={isPublished ? handleUnpublish : handlePublish}
            disabled={isPublished ? !onUnpublish || isPublishing : !onPublish || isPublishing}
          >
            {actionLabel}
          </Button>
        </div>
        {error ? (
          <p className="mt-3 text-xs text-red-500">{error}</p>
        ) : null}
        <div className="mt-4 space-y-2 text-xs text-text-muted">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-text-muted">
            Share
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button className="rounded-full border border-border px-3 py-2 text-xs text-text-muted hover:text-text">
              Share on X
            </button>
            <button className="rounded-full border border-border px-3 py-2 text-xs text-text-muted hover:text-text">
              Share on Facebook
            </button>
          </div>
        </div>
        <div className="mt-4 space-y-2 text-xs text-text-muted">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-text-muted">
            Share link
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-3 py-2">
            <span className="truncate text-xs text-text-muted">{shareLabel}</span>
            <button
              className="ml-auto text-xs font-medium text-brand hover:text-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
              onClick={handleCopy}
              disabled={!canCopy}
            >
              Copy
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
