"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { isDemoRuntime } from "@/lib/runtime";

export default function AuthGuard() {
  const router = useRouter();

  useEffect(() => {
    if (isDemoRuntime()) return;

    let isActive = true;
    const syncSession = async () => {
      try {
        await api.getCurrentUser();
      } catch (error) {
        const status = (error as { status?: number })?.status;
        if (!isActive) return;
        if (status === 401 || status === 404) {
          api.logout();
          router.replace("/signup");
          router.refresh();
        }
      }
    };

    syncSession();

    const handleStorage = (event: StorageEvent) => {
      if (event.key === "kit.userId" || event.key === "kit.workspaceId") {
        syncSession();
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      isActive = false;
      window.removeEventListener("storage", handleStorage);
    };
  }, [router]);

  return null;
}
