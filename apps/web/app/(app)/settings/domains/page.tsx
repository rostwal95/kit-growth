"use client";

import PageHeader from "@/components/shell/PageHeader";
import SettingsShell from "@/components/settings/SettingsShell";
import DomainSettingsForm from "@/components/settings/DomainSettingsForm";
import { useWorkspaceSettings } from "@/lib/useWorkspaceSettings";

export default function DomainsPage() {
  const { settings, setSettings, isLoading, isSaving } = useWorkspaceSettings();

  return (
    <div className="flex flex-col gap-8 pb-10">
      <PageHeader title="Domains" />
      <SettingsShell>
        <DomainSettingsForm
          settings={settings}
          onChange={setSettings}
          isLoading={isLoading}
          isSaving={isSaving}
        />
      </SettingsShell>
    </div>
  );
}
