"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { WorkspaceSettings } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

export const defaultWorkspaceSettings: WorkspaceSettings = {
  domain: { customDomain: "", verified: false },
  seo: { title: "", description: "" },
  analytics: { googleAnalyticsId: "", facebookPixelId: "" },
};

export const useWorkspaceSettings = () => {
  const repository = useMemo(
    () => createBrowserAppServices().workspaceSettings,
    [],
  );
  const [settings, setSettings] = useState<WorkspaceSettings>(
    defaultWorkspaceSettings,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLoaded = useRef(false);

  useEffect(() => {
    let isMounted = true;
    const loadSettings = async () => {
      setIsLoading(true);
      try {
        const data = await repository.get();
        if (isMounted) {
          setSettings(data);
          hasLoaded.current = true;
        }
      } catch (error) {
        console.error("Failed to load settings", error);
        toast.error("Failed to load settings");
      } finally {
        if (isMounted) {
          setIsLoading(false);
          hasLoaded.current = true;
        }
      }
    };

    loadSettings();
    return () => {
      isMounted = false;
      if (saveTimeout.current) {
        clearTimeout(saveTimeout.current);
      }
    };
  }, [repository]);

  useEffect(() => {
    if (!hasLoaded.current) {
      return;
    }
    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }
    saveTimeout.current = setTimeout(async () => {
      setIsSaving(true);
      try {
        await repository.update(settings);
      } catch (error) {
        console.error("Failed to save settings", error);
        toast.error("Failed to save settings");
      } finally {
        setIsSaving(false);
      }
    }, 600);
  }, [repository, settings]);

  return { settings, setSettings, isLoading, isSaving };
};
