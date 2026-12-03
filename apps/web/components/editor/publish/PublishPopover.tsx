"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type PublishResult = {
  shareUrl?: string;
};

type PublishPopoverProps = {
  onPublish?: () => Promise<PublishResult | void>;
  onUnpublish?: () => Promise<void>;
  published?: boolean;
  previewUrl?: string | null;
  localPreview?: boolean;
};

export default function PublishPopover({
  onPublish,
  onUnpublish,
  published,
  previewUrl,
  localPreview,
}: PublishPopoverProps) {
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishedHere, setPublishedHere] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const isPublished = published ?? publishedHere;
  const shareUrl = isPublished ? (resultUrl ?? previewUrl) : null;

  const handlePublish = async () => {
    if (!onPublish || isPublishing) {
      return;
    }
    setIsPublishing(true);
    setError(null);
    try {
      const result = await onPublish();
      setPublishedHere(true);
      setResultUrl(result?.shareUrl ?? null);
      toast.success(
        localPreview ? "Published in this browser" : "Published successfully",
      );
    } catch (err) {
      setPublishedHere(false);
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
      setPublishedHere(false);
      setResultUrl(null);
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
          {localPreview ? "Publish in this browser" : "Publish & share"}
        </div>
        <p className="mt-2 text-xs text-text-muted">
          {localPreview
            ? "Open a preview in this browser and submit a test signup. No email is sent."
            : "Share your capture once it is published."}
        </p>
        <div className="mt-4">
          <Button
            size="sm"
            className="w-full"
            onClick={isPublished ? handleUnpublish : handlePublish}
            disabled={
              isPublished
                ? !onUnpublish || isPublishing
                : !onPublish || isPublishing
            }
          >
            {actionLabel}
          </Button>
        </div>
        {error ? <p className="mt-3 text-xs text-red-500">{error}</p> : null}
        {localPreview ? (
          shareUrl && (
            <a
              href={shareUrl}
              className="mt-4 inline-block text-sm font-medium text-brand hover:underline"
            >
              Open published preview
            </a>
          )
        ) : (
          <div className="mt-4 space-y-2 text-xs text-text-muted">
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-text-muted">
              Share link
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-3 py-2">
              <span className="truncate text-xs text-text-muted">
                {shareLabel}
              </span>
              <button
                className="ml-auto text-xs font-medium text-brand hover:text-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                onClick={handleCopy}
                disabled={!canCopy}
              >
                Copy
              </button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
