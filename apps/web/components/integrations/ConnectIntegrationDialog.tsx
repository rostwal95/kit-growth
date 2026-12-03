"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type ConnectIntegrationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  integrationName: string;
  onConnect: () => void;
  isConnecting?: boolean;
  storageScope: "browser" | "workspace";
};

export default function ConnectIntegrationDialog({
  open,
  onOpenChange,
  integrationName,
  onConnect,
  isConnecting,
  storageScope,
}: ConnectIntegrationDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect {integrationName}</DialogTitle>
          <DialogDescription>
            Preview a {integrationName} connection with fixture data. The
            simulated connection is saved in this {storageScope}.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onConnect} disabled={isConnecting}>
            {isConnecting ? "Connecting…" : "Simulate connection"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
