"use client";

import { useEffect, useRef } from "react";
import { api } from "@/lib/api";
import { isDemoRuntime } from "@/lib/runtime";

type ProfileViewTrackerProps = {
  workspaceId: string;
  handle?: string | null;
};

export default function ProfileViewTracker({ workspaceId, handle }: ProfileViewTrackerProps) {
  const eventIdRef = useRef<string | null>(null);
  const occurredAtRef = useRef<string | null>(null);

  useEffect(() => {
    if (!workspaceId || isDemoRuntime()) {
      return;
    }
    eventIdRef.current ||= crypto.randomUUID();
    occurredAtRef.current ||= new Date().toISOString();

    api
      .trackEvent({
        event_id: eventIdRef.current,
        event_type: "profile_view",
        workspace_id: workspaceId,
        content_type: "creator_profile",
        content_id: workspaceId,
        occurred_at: occurredAtRef.current,
        properties: { handle: handle || undefined },
      })
      .catch(() => {
        // Ignore tracking failures.
      });
  }, [handle, workspaceId]);

  return null;
}
