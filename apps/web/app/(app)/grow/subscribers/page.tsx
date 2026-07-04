"use client";

import { useMemo } from "react";
import SubscribersWorkspace from "@/components/subscribers/SubscribersWorkspace";
import { createBrowserAppServices } from "@/lib/services/browser";

export type Filter = {
  id: string;
  type: string;
  value: string;
};

export default function GrowSubscribersPage() {
  const services = useMemo(() => createBrowserAppServices(), []);
  return <SubscribersWorkspace repository={services.subscribers} />;
}
