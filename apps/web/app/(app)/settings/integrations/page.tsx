import PageHeader from "@/components/shell/PageHeader";
import SettingsShell from "@/components/settings/SettingsShell";
import IntegrationsGrid from "@/components/integrations/IntegrationsGrid";
import WebhookEndpointsTable from "@/components/integrations/WebhookEndpointsTable";
import { Separator } from "@/components/ui/separator";

export default function IntegrationsPage() {
  return (
    <div className="flex flex-col gap-8 pb-10">
      <PageHeader title="Integrations" />

      <SettingsShell>
        <p className="text-sm text-text-muted">
          Integration connections use fixture data and require no credentials.
        </p>
        <IntegrationsGrid />
        <Separator />
        <WebhookEndpointsTable />
      </SettingsShell>
    </div>
  );
}
