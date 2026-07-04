"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ConnectIntegrationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integrationName: string;
  onConnect: (apiKey: string) => void;
  isConnecting?: boolean;
  simulated?: boolean;
};

export default function ConnectIntegrationDialog({
  open,
  onOpenChange,
  integrationName,
  onConnect,
  isConnecting,
  simulated = false,
}: ConnectIntegrationDialogProps) {
  const [apiKey, setApiKey] = useState("");

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setApiKey("");
    onOpenChange(nextOpen);
  };

  const handleConnect = () => {
    onConnect(apiKey);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect {integrationName}</DialogTitle>
          <DialogDescription>
            {simulated
              ? `Preview a ${integrationName} connection without sharing credentials or contacting an external service.`
              : `Enter your API key to connect ${integrationName} to your account.`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {simulated ? (
            <div
              className="rounded-[10px] border border-brand/30 bg-brand-soft p-4 text-sm text-text-muted"
              role="status"
            >
              <p className="font-semibold text-text">Simulation mode</p>
              <p className="mt-1">
                The connected state is stored only in this browser. No API key
                or external request is used.
              </p>
            </div>
          ) : (
            <div className="grid gap-2">
              <Label htmlFor="api-key">API key</Label>
              <Input
                id="api-key"
                type="password"
                placeholder="sk_..."
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleConnect} disabled={isConnecting}>
            {isConnecting
              ? "Connecting…"
              : simulated
                ? "Simulate connection"
                : "Connect"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
