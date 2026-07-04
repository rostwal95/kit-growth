"use client";

import { useState } from "react";
import PageHeader from "@/components/shell/PageHeader";
import SettingsShell from "@/components/settings/SettingsShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function TeamPage() {
  const [email, setEmail] = useState("");

  const handleInvite = () => {
    if (!email.trim()) {
      toast.error("Enter an email address");
      return;
    }
    toast.success("Invite queued");
    setEmail("");
  };

  return (
    <div className="flex flex-col gap-8 pb-10">
      <PageHeader title="Team" />
      <SettingsShell>
        <Card>
          <CardHeader>
            <CardTitle>Invite teammates</CardTitle>
            <CardDescription>
              Add teammates to manage this workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">Email address</Label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Input
                  id="invite-email"
                  placeholder="teammate@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <Button type="button" onClick={handleInvite}>
                  Send invite
                </Button>
              </div>
            </div>
            <div className="rounded-lg border border-dashed border-border bg-surface-muted px-4 py-6 text-center text-sm text-text-muted">
              No team members yet.
            </div>
          </CardContent>
        </Card>
      </SettingsShell>
    </div>
  );
}
