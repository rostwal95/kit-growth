"use client";

import PageHeader from "@/components/shell/PageHeader";
import SettingsShell from "@/components/settings/SettingsShell";
import DomainSettingsForm from "@/components/settings/DomainSettingsForm";
import SeoAnalyticsPanel from "@/components/settings/SeoAnalyticsPanel";
import IncentiveEmailDialog from "@/components/settings/IncentiveEmailDialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useWorkspaceSettings } from "@/lib/useWorkspaceSettings";

export default function SettingsPage() {
  const { settings, setSettings, isLoading, isSaving } = useWorkspaceSettings();

  return (
    <div className="flex flex-col gap-8 pb-10">
      <PageHeader title="Settings" />

      <SettingsShell>
        <DomainSettingsForm
          settings={settings}
          onChange={setSettings}
          isLoading={isLoading}
          isSaving={isSaving}
        />
        <SeoAnalyticsPanel
          settings={settings}
          onChange={setSettings}
          isLoading={isLoading}
        />

        <Card>
          <CardHeader>
            <CardTitle>Incentive Email</CardTitle>
            <CardDescription>
              Configure the email sent to new subscribers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <IncentiveEmailDialog />
          </CardContent>
        </Card>
      </SettingsShell>
    </div>
  );
}
