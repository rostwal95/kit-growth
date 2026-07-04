"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const DEFAULT_API_URL = "http://localhost:3001/v1";
const DEFAULT_HEALTH_URL = buildHealthUrl(
  process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL,
);

type ApiStatus = "unknown" | "ok" | "down";

function buildHealthUrl(baseUrl: string) {
  const trimmed = baseUrl.replace(/\/$/, "");
  if (trimmed.endsWith("/v1")) {
    return `${trimmed.slice(0, -3)}/health`;
  }
  return `${trimmed}/health`;
}

export default function ApiStatusBanner() {
  const [status, setStatus] = useState<ApiStatus>("unknown");
  const [isChecking, setIsChecking] = useState(false);
  const healthUrl = DEFAULT_HEALTH_URL;
  const isMountedRef = useRef(true);
  const checkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const checkHealth = useCallback(
    async (showProgress = true) => {
      if (!isMountedRef.current) {
        return;
      }
      if (showProgress) setIsChecking(true);
      const controller = new AbortController();
      if (checkTimeoutRef.current) {
        clearTimeout(checkTimeoutRef.current);
      }
      checkTimeoutRef.current = setTimeout(() => controller.abort(), 2500);

      try {
        const response = await fetch(healthUrl, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (isMountedRef.current) {
          setStatus(response.ok ? "ok" : "down");
        }
      } catch {
        if (isMountedRef.current) {
          setStatus("down");
        }
      } finally {
        if (showProgress && isMountedRef.current) {
          setIsChecking(false);
        }
      }
    },
    [healthUrl],
  );

  useEffect(() => {
    isMountedRef.current = true;
    const initialCheckId = window.setTimeout(() => void checkHealth(false), 0);
    const intervalId = setInterval(() => void checkHealth(false), 30000);
    return () => {
      isMountedRef.current = false;
      window.clearTimeout(initialCheckId);
      if (checkTimeoutRef.current) {
        clearTimeout(checkTimeoutRef.current);
      }
      clearInterval(intervalId);
    };
  }, [checkHealth]);

  if (status !== "down") {
    return null;
  }

  return (
    <div className="border-b border-warning-border bg-warning-soft text-warning">
      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-4 px-4 py-2 text-xs sm:px-6 lg:px-10">
        <span>
          API is unreachable. Start the Rails server or update
          `NEXT_PUBLIC_API_URL`.
        </span>
        <Button
          variant="outline"
          size="sm"
          className="h-7 border-warning-border text-warning hover:bg-warning-soft"
          onClick={() => void checkHealth()}
          disabled={isChecking}
        >
          {isChecking ? "Checking..." : "Retry"}
        </Button>
      </div>
    </div>
  );
}
