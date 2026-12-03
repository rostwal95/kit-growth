"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import SubscribersWorkspace from "@/components/subscribers/SubscribersWorkspace";
import { createBrowserAppServices } from "@/lib/services/browser";

export type Filter = {
  id: string;
  type: string;
  value: string;
};

function SubscriberList() {
  const services = useMemo(() => createBrowserAppServices(), []);
  const inactive = useSearchParams().get("view") === "inactive";
  return (
    <SubscribersWorkspace
      key={inactive ? "inactive" : "all"}
      repository={services.subscribers}
      initialInactive={inactive}
    />
  );
}

export default function GrowSubscribersPage() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-sm text-text-muted">
          Loading subscribers…
        </p>
      }
    >
      <SubscriberList />
    </Suspense>
  );
}
