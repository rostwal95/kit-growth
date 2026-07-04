"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { WorkspaceSettings } from "@/lib/api";
import { toast } from "sonner";

type DomainSettingsFormProps = {
  settings: WorkspaceSettings;
  onChange: (settings: WorkspaceSettings) => void;
  isLoading?: boolean;
  isSaving?: boolean;
};

export default function DomainSettingsForm({
  settings,
  onChange,
  isLoading,
  isSaving,
}: DomainSettingsFormProps) {
  const { domain } = settings;
  const isVerified = Boolean(domain.verified);

  const handleVerify = () => {
    if (!domain.customDomain.trim()) {
      toast.error("Enter a domain first");
      return;
    }
    onChange({
      ...settings,
      domain: {
        ...domain,
        verified: true,
      },
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Custom Domain</CardTitle>
        <CardDescription>
          Connect your own domain to your landing pages and profile.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="domain">Domain Name</Label>
          <div className="flex gap-2">
            <Input
              id="domain"
              placeholder="www.example.com"
              value={domain.customDomain}
              onChange={(event) =>
                onChange({
                  ...settings,
                  domain: {
                    ...domain,
                    customDomain: event.target.value,
                    verified: false,
                  },
                })
              }
              disabled={isLoading}
            />
            <Button onClick={handleVerify} disabled={isLoading || isSaving}>
              {isVerified ? "Verified" : "Verify"}
            </Button>
          </div>
          <p className="text-xs text-text-muted">
            Enter the domain you want to use. We&apos;ll provide DNS records to
            verify ownership.
          </p>
          <p className="text-xs text-text-muted">
            Status: {isVerified ? "Verified" : "Not verified"}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
