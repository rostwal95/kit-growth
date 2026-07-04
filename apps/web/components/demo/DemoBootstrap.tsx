"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { createBrowserAppServices } from "@/lib/services/browser";

const BOOTSTRAP_WATCHDOG_MS = 3_000;

export default function DemoBootstrap() {
  const router = useRouter();
  const [recovered, setRecovered] = useState(false);

  useEffect(() => {
    let active = true;
    const watchdog = window.setTimeout(() => {
      if (!active) return;
      setRecovered(true);
      router.replace("/dashboard");
    }, BOOTSTRAP_WATCHDOG_MS);

    const bootstrap = async () => {
      try {
        const services = createBrowserAppServices();
        await services.demoSession?.getState();
      } catch {
        if (active) setRecovered(true);
      } finally {
        window.clearTimeout(watchdog);
        if (active) router.replace("/dashboard");
      }
    };

    void bootstrap();

    return () => {
      active = false;
      window.clearTimeout(watchdog);
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
      <div className="text-center">
        <LoaderCircle
          className="mx-auto h-7 w-7 animate-spin text-sky-600"
          aria-hidden="true"
        />
        <h1 className="mt-4 text-lg font-semibold">
          Preparing your demo workspace
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {recovered
            ? "Storage was unavailable, so a fresh in-memory demo was opened."
            : "Loading deterministic, browser-local data…"}
        </p>
      </div>
    </main>
  );
}
