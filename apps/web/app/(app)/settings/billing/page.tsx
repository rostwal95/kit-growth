import PageHeader from "@/components/shell/PageHeader";
import SettingsShell from "@/components/settings/SettingsShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function BillingPage() {
  return (
    <div className="flex flex-col gap-8 pb-10">
      <PageHeader title="Billing" />
      <SettingsShell>
        <Card>
          <CardHeader>
            <CardTitle>Billing overview</CardTitle>
            <CardDescription>
              Billing details are managed through the account portal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm">
              Open billing portal
            </Button>
          </CardContent>
        </Card>
      </SettingsShell>
    </div>
  );
}
