"use client";

import { Info, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createBrowserAppServices } from "@/lib/services/browser";

export default function DemoModeBanner() {
  const [isResetting, setIsResetting] = useState(false);

  const reset = async () => {
    const services = createBrowserAppServices();
    if (!services.demoSession) return;

    setIsResetting(true);
    await services.demoSession.reset();
    window.location.reload();
  };

  return (
    <div className="border-b border-border bg-surface text-text-muted">
      <div className="mx-auto flex min-h-11 w-full max-w-[1600px] items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            Interactive demo · Data stays in this browser · External
            communications are simulated
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="relative z-10 h-7 shrink-0 justify-center gap-2 px-2 text-text-muted hover:bg-surface-muted hover:text-text"
          onClick={reset}
          disabled={isResetting}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {isResetting ? "Resetting…" : "Reset demo"}
        </Button>
      </div>
    </div>
  );
}
