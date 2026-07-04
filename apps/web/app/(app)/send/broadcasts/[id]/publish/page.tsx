"use client";

import { useEffect, useMemo, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import AudienceBuilder from "@/components/broadcasts/publish/AudienceBuilder";
import SchedulePicker from "@/components/broadcasts/publish/SchedulePicker";
import type { Broadcast, Segment, Tag } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

type BroadcastPublishPageProps = {
  params: Promise<{
    id: string;
  }>;
};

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
  const [scheduleType, setScheduleType] = useState<"now" | "later">("now");
  const [scheduleDate, setScheduleDate] = useState<Date | undefined>(
    new Date(),
  );
  const [scheduleTime, setScheduleTime] = useState("09:00");
  const [audienceType, setAudienceType] = useState<"all" | "segment" | "tag">(
    "all",
  );
  const [audienceId, setAudienceId] = useState<string | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [allSubscribersCount, setAllSubscribersCount] = useState<number | null>(
    null,
  );

  useEffect(() => {
    const fetchBroadcast = async () => {
      try {
        const data = await services.broadcasts.get(id);
        setBroadcast(data);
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
        const [segmentsData, tagsData, analytics] = await Promise.all([
          services.audienceOrganization.listSegments(),
          services.audienceOrganization.listTags(),
          services.subscribers.getAnalytics(),
        ]);
        setSegments(segmentsData);
        setTags(tagsData);
        setAllSubscribersCount(analytics.totals?.active_subscribers ?? null);
      } catch {}
    };

    void loadAudienceData();
  }, [services]);

  const scheduledAt = useMemo(() => {
    if (!scheduleDate || !scheduleTime) return null;
    const [hours, minutes] = scheduleTime
      .split(":")
      .map((value) => Number.parseInt(value, 10));
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
    const next = new Date(scheduleDate);
    next.setHours(hours, minutes, 0, 0);
    return next;
  }, [scheduleDate, scheduleTime]);

  const estimatedRecipients = useMemo(() => {
    if (audienceType === "segment") {
      return (
        segments.find((segment) => segment.id === audienceId)
          ?.estimated_count ?? null
      );
    }
    if (audienceType === "tag") {
      return (
        tags.find((tag) => tag.id === audienceId)?.subscriber_count ?? null
      );
    }
    return allSubscribersCount;
  }, [audienceType, audienceId, segments, tags, allSubscribersCount]);

  const handleSaveDraft = async () => {
    if (!broadcast || isSaving) return;
    setIsSaving(true);
    try {
      await services.broadcasts.update(broadcast.id, {
        status: "draft",
        scheduled_for: null,
      });
      toast.success("Draft saved");
    } catch {
      toast.error("Failed to save draft");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSend = async () => {
    if (!broadcast || isSending) return;
    if (!broadcast.subject || !broadcast.subject.trim()) {
      toast.error("Add a subject line before sending");
      router.push(`/send/broadcasts/${broadcast.id}/edit`);
      return;
    }
    if ((audienceType === "segment" || audienceType === "tag") && !audienceId) {
      toast.error(`Select a ${audienceType} before sending`);
      return;
    }
    setIsSending(true);
    try {
      if (scheduleType === "later") {
        if (!scheduledAt) {
          toast.error("Pick a date and time");
          setIsSending(false);
          return;
        }
        await services.broadcasts.update(broadcast.id, {
          status: "scheduled",
          scheduled_for: scheduledAt.toISOString(),
        });
        toast.success("Broadcast scheduled");
      } else {
        await services.broadcasts.send(broadcast.id, {
          audience: {
            type: audienceType === "all" ? "all_active" : audienceType,
            id: audienceId || undefined,
          },
        });
        toast.success("Broadcast sending");
      }
      router.push("/send/broadcasts");
    } catch {
      toast.error("Failed to send broadcast");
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

  return (
    <div className="min-h-screen bg-bg pb-20">
      {/* Header */}
      <div className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-border bg-surface px-4 shadow-sm sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <Link
            href="/send/broadcasts"
            className="text-text-muted hover:text-text"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-text">Review and Send</h1>
            <p className="text-xs text-text-muted">
              {broadcast.subject || broadcast.name}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={handleSaveDraft}
            disabled={isSaving}
          >
            {isSaving ? "Saving..." : "Save Draft"}
          </Button>
          <Button className="gap-2" onClick={handleSend} disabled={isSending}>
            <Send className="h-4 w-4" />
            {isSending ? "Sending..." : "Send Broadcast"}
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">Ready to send?</h2>
          <p className="text-text-muted">
            Review your audience and schedule before sending.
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
            estimatedCount={estimatedRecipients}
          />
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
