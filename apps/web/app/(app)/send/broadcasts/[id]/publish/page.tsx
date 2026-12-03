"use client";

import { useEffect, useMemo, useRef, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import AudienceBuilder from "@/components/broadcasts/publish/AudienceBuilder";
import SchedulePicker from "@/components/broadcasts/publish/SchedulePicker";
import {
  broadcastSendKey,
  type Broadcast,
  type BroadcastAudience,
  type BroadcastReview,
  type Segment,
  type Tag,
} from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { BroadcastReviewChangedError } from "@/lib/demo/broadcastReview";

type BroadcastPublishPageProps = {
  params: Promise<{
    id: string;
  }>;
};

const statusTitles: Partial<Record<Broadcast["status"], string>> = {
  sending: "Broadcast processing",
  sent: "Broadcast sent",
  failed: "Delivery incomplete",
};

const previewPolicy =
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; img-src data:\">" +
  "<style>a{pointer-events:none}</style>";

function isStaleReview(error: unknown) {
  if (error instanceof BroadcastReviewChangedError) return true;
  const payload = (error as { payload?: { error?: { code?: string } } } | null)
    ?.payload;
  return payload?.error?.code === "stale_review";
}

export default function BroadcastPublishPage({
  params,
}: BroadcastPublishPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const services = useMemo(() => createBrowserAppServices(), []);
  const [broadcast, setBroadcast] = useState<Broadcast | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const approvalRequest = useRef<{ fingerprint: string; id: string } | null>(
    null,
  );
  const [scheduleType, setScheduleType] = useState<"now" | "later">("now");
  const [scheduleDate, setScheduleDate] = useState<Date | undefined>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow;
  });
  const [scheduleTime, setScheduleTime] = useState("09:00");
  const [audienceType, setAudienceType] = useState<
    "" | "all" | "segment" | "tag"
  >("");
  const [audienceId, setAudienceId] = useState<string | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [reviewAttempt, setReviewAttempt] = useState(0);
  const [reviewResult, setReviewResult] = useState<{
    audience: BroadcastAudience;
    attempt: number;
    snapshot?: BroadcastReview;
    error?: string;
  } | null>(null);
  const canSend = services.runtime === "demo" || broadcast?.can_send === true;

  useEffect(() => {
    const fetchBroadcast = async () => {
      try {
        const data = await services.broadcasts.get(id);
        setBroadcast(data);
        if (data.status === "scheduled" && data.scheduled_for) {
          const date = new Date(data.scheduled_for);
          if (Number.isFinite(date.getTime())) {
            setScheduleType("later");
            setScheduleDate(date);
            setScheduleTime(
              `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`,
            );
          }
        }
      } catch {
        toast.error("Failed to load broadcast");
      } finally {
        setIsLoading(false);
      }
    };

    void fetchBroadcast();
  }, [id, services]);

  useEffect(() => {
    const loadAudienceData = async () => {
      try {
        const [segmentsData, tagsData] = await Promise.all([
          services.audienceOrganization.listSegments(),
          services.audienceOrganization.listTags(),
        ]);
        setSegments(segmentsData);
        setTags(tagsData);
      } catch {}
    };

    void loadAudienceData();
  }, [services]);

  const scheduledAt = useMemo(() => {
    if (!scheduleDate || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(scheduleTime))
      return null;
    const [hours, minutes] = scheduleTime
      .split(":")
      .map((value) => Number.parseInt(value, 10));
    const next = new Date(scheduleDate);
    next.setHours(hours, minutes, 0, 0);
    return next;
  }, [scheduleDate, scheduleTime]);

  const audience = useMemo<BroadcastAudience | null>(() => {
    if (audienceType === "all") return { type: "all_active" };
    return audienceType && audienceId
      ? { type: audienceType, id: audienceId }
      : null;
  }, [audienceType, audienceId]);

  useEffect(() => {
    if (!canSend || !broadcast || !audience) return;
    let current = true;
    const context = { audience, attempt: reviewAttempt };
    void services.broadcasts.review(broadcast.id, audience).then(
      (snapshot) => {
        if (current) setReviewResult({ ...context, snapshot });
      },
      (error: unknown) => {
        if (current) {
          setReviewResult({
            ...context,
            error:
              error instanceof Error ? error.message : "Could not load review.",
          });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [broadcast, audience, canSend, reviewAttempt, services]);

  const currentReview =
    reviewResult?.audience === audience &&
    reviewResult?.attempt === reviewAttempt
      ? reviewResult
      : null;
  const review = currentReview?.snapshot;

  const handleCancelSchedule = async () => {
    if (!canSend || !broadcast || isSaving) return;
    setIsSaving(true);
    try {
      const draft = await services.broadcasts.update(broadcast.id, {
        status: "draft",
        scheduled_for: null,
      });
      approvalRequest.current = null;
      setBroadcast(draft);
      setScheduleType("now");
      toast.success("Schedule cancelled. Your draft is saved.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to cancel the schedule",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSend = async () => {
    if (
      !canSend ||
      !broadcast ||
      !audience ||
      !review?.recipient_count ||
      isSending
    )
      return;
    if (
      scheduleType === "later" &&
      (!scheduledAt || scheduledAt.getTime() <= Date.now())
    ) {
      toast.error("Pick a future date and time");
      return;
    }

    const scheduledFor =
      scheduleType === "later" ? scheduledAt?.toISOString() : undefined;
    const fingerprint = broadcastSendKey(
      broadcast.id,
      audience,
      review.revision,
      scheduledFor,
    );
    if (approvalRequest.current?.fingerprint !== fingerprint) {
      approvalRequest.current = { fingerprint, id: crypto.randomUUID() };
    }
    setIsSending(true);
    try {
      await services.broadcasts.send(broadcast.id, {
        audience,
        reviewRevision: review.revision,
        scheduledFor,
        idempotencyKey: approvalRequest.current.id,
      });
      const simulated = services.runtime === "demo";
      toast.success(
        scheduledFor
          ? simulated
            ? "Simulated broadcast scheduled"
            : "Broadcast scheduled"
          : simulated
            ? "Simulated broadcast sent"
            : "Broadcast sending",
      );
      router.push("/send/broadcasts");
    } catch (error) {
      if (isStaleReview(error)) {
        setReviewResult({
          audience,
          attempt: reviewAttempt,
          error:
            "The broadcast or audience changed. Review again before sending.",
        });
      }
      toast.error(
        error instanceof Error ? error.message : "Failed to send broadcast",
      );
    } finally {
      setIsSending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!broadcast) {
    return (
      <div className="p-6 text-sm text-text-muted">Broadcast not found.</div>
    );
  }

  const hasApprovedSchedule =
    broadcast.status === "scheduled" && Boolean(broadcast.audience?.type);
  const title = hasApprovedSchedule
    ? "Broadcast scheduled"
    : statusTitles[broadcast.status];
  if (title) {
    return (
      <section
        aria-labelledby="broadcast-delivery-title"
        className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6"
      >
        <Button asChild variant="ghost">
          <Link href="/send/broadcasts">
            <ArrowLeft aria-hidden="true" /> Broadcasts
          </Link>
        </Button>
        <h1
          id="broadcast-delivery-title"
          className="text-2xl font-bold text-text"
        >
          {title}
        </h1>
        <p className="text-text">{broadcast.subject || broadcast.name}</p>
        {broadcast.audience?.label && (
          <p className="text-text-muted">{broadcast.audience.label}</p>
        )}
        {hasApprovedSchedule && broadcast.scheduled_for && (
          <p className="text-text-muted">
            <time dateTime={broadcast.scheduled_for}>
              {new Intl.DateTimeFormat(undefined, {
                dateStyle: "long",
                timeStyle: "short",
              }).format(new Date(broadcast.scheduled_for))}
            </time>
          </p>
        )}
        {hasApprovedSchedule && services.runtime === "demo" && (
          <p className="text-text-muted">
            This send is simulated when you next view Broadcasts after the
            scheduled time.
          </p>
        )}
        {hasApprovedSchedule && canSend && (
          <Button
            variant="outline"
            onClick={handleCancelSchedule}
            disabled={isSaving}
          >
            {isSaving ? "Cancelling..." : "Cancel schedule"}
          </Button>
        )}
      </section>
    );
  }

  if (!canSend) {
    return (
      <section
        aria-labelledby="send-permission-heading"
        className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6"
      >
        <h1
          id="send-permission-heading"
          className="text-2xl font-bold text-text"
        >
          Broadcast approval
        </h1>
        <p className="text-text-muted">
          A workspace owner or admin can review and send this draft.
        </p>
        <Button asChild variant="outline">
          <Link href={`/send/broadcasts/${broadcast.id}/edit`}>
            Back to draft
          </Link>
        </Button>
      </section>
    );
  }

  return (
    <div className="min-h-screen bg-bg pb-20">
      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-border bg-surface px-3 py-2 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <Button asChild size="icon-sm" variant="ghost">
            <Link href="/send/broadcasts" aria-label="Back to broadcasts">
              <ArrowLeft aria-hidden="true" />
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-text">Review and Send</h1>
            <p className="truncate text-xs text-text-muted">
              {broadcast.subject || broadcast.name}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          {broadcast.status === "scheduled" ? (
            <Button
              variant="outline"
              onClick={handleCancelSchedule}
              disabled={isSaving || isSending}
            >
              {isSaving ? "Cancelling..." : "Cancel schedule"}
            </Button>
          ) : (
            <Button variant="outline" asChild>
              <Link href={`/send/broadcasts/${broadcast.id}/edit`}>
                Back to draft
              </Link>
            </Button>
          )}
          <Button
            className="ml-auto gap-2"
            onClick={handleSend}
            disabled={isSending || !review?.recipient_count}
          >
            <Send className="h-4 w-4" />
            {isSending
              ? "Saving..."
              : scheduleType === "later"
                ? "Schedule broadcast"
                : "Send broadcast"}
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">Ready to send?</h2>
          <p className="text-text-muted">
            Confirm the audience and send time. After approval, this version and
            the selected recipients are saved together.
          </p>
        </div>

        <div className="grid gap-8">
          <AudienceBuilder
            audienceType={audienceType}
            onAudienceTypeChange={(value) => {
              setAudienceType(value);
              setAudienceId(null);
            }}
            segments={segments}
            tags={tags}
            selectedId={audienceId}
            onSelectedIdChange={setAudienceId}
            recipientCount={review?.recipient_count ?? null}
          />
          {audience && !currentReview && (
            <p role="status" className="text-sm text-text-muted">
              Checking recipients and preparing the email preview…
            </p>
          )}
          {currentReview?.error && (
            <div className="space-y-2">
              <p role="alert" className="text-sm text-text">
                {currentReview.error}
              </p>
              <Button
                variant="outline"
                onClick={() => setReviewAttempt((attempt) => attempt + 1)}
              >
                Refresh review
              </Button>
            </div>
          )}
          {review && (
            <section
              aria-labelledby="email-review-heading"
              className="space-y-3 rounded-xl border border-border bg-surface p-4 sm:p-6"
            >
              <h3 id="email-review-heading" className="font-semibold text-text">
                Email preview
              </h3>
              <div className="space-y-1 break-words text-sm">
                <p>
                  <span className="font-medium">Subject</span> {review.subject}
                </p>
                <p>
                  <span className="font-medium">From</span>{" "}
                  {review.from_name
                    ? `${review.from_name} <${review.from_email}>`
                    : review.from_email}
                </p>
                {review.preview_text && (
                  <p>
                    <span className="font-medium">Preview text</span>{" "}
                    {review.preview_text}
                  </p>
                )}
              </div>
              <iframe
                title="Reviewed email body"
                sandbox=""
                tabIndex={-1}
                srcDoc={review.html.replace("<head>", `<head>${previewPolicy}`)}
                className="h-64 w-full rounded-md border border-border bg-white"
              />
              {review.recipient_count === 0 && (
                <p role="status" className="text-sm text-text-muted">
                  No active subscribers match this audience.
                </p>
              )}
            </section>
          )}
          <SchedulePicker
            scheduleType={scheduleType}
            onScheduleTypeChange={setScheduleType}
            date={scheduleDate}
            onDateChange={setScheduleDate}
            time={scheduleTime}
            onTimeChange={setScheduleTime}
          />
        </div>
      </div>
    </div>
  );
}
