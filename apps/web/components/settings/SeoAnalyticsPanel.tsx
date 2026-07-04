"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WorkspaceSettings } from "@/lib/api";

type SeoAnalyticsPanelProps = {
  settings: WorkspaceSettings;
  onChange: (settings: WorkspaceSettings) => void;
  isLoading?: boolean;
};

export default function SeoAnalyticsPanel({ settings, onChange, isLoading }: SeoAnalyticsPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>SEO & Analytics</CardTitle>
        <CardDescription>
          Configure global SEO settings and analytics tracking codes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="meta-title">Default Meta Title</Label>
          <Input
            id="meta-title"
            placeholder="My Awesome Newsletter"
            value={settings.seo.title}
            onChange={(event) =>
              onChange({
                ...settings,
                seo: { ...settings.seo, title: event.target.value },
              })
            }
            disabled={isLoading}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="meta-desc">Default Meta Description</Label>
          <Input
            id="meta-desc"
            placeholder="Subscribe for weekly updates..."
            value={settings.seo.description}
            onChange={(event) =>
              onChange({
                ...settings,
                seo: { ...settings.seo, description: event.target.value },
              })
            }
            disabled={isLoading}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="ga">Google Analytics ID</Label>
            <Input
              id="ga"
              placeholder="G-XXXXXXXXXX"
              value={settings.analytics.googleAnalyticsId}
              onChange={(event) =>
                onChange({
                  ...settings,
                  analytics: { ...settings.analytics, googleAnalyticsId: event.target.value },
                })
              }
              disabled={isLoading}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fb">Facebook Pixel ID</Label>
            <Input
              id="fb"
              placeholder="1234567890"
              value={settings.analytics.facebookPixelId}
              onChange={(event) =>
                onChange({
                  ...settings,
                  analytics: { ...settings.analytics, facebookPixelId: event.target.value },
                })
              }
              disabled={isLoading}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
