"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Copy, FileStack } from "lucide-react";
import { toast } from "sonner";

interface RecommendationsSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function RecommendationsSettingsModal({
  open,
  onOpenChange,
}: RecommendationsSettingsModalProps) {
  const [enableDefault, setEnableDefault] = useState(true);
  const [networkEnabled, setNetworkEnabled] = useState(true);
  const [showPlacements, setShowPlacements] = useState(false);
  const [formsEnabled, setFormsEnabled] = useState(true);
  const [landingPagesEnabled, setLandingPagesEnabled] = useState(true);
  const sharePath = "/sunday-dispatch";

  const copyShareUrl = async () => {
    const shareUrl = new URL(sharePath, window.location.origin).toString();
    await navigator.clipboard.writeText(shareUrl);
    toast.success("Share link copied");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Recommendation settings</DialogTitle>
        </DialogHeader>
        <div className="grid gap-6 py-4">
          <div className="grid gap-2">
            <h3 className="font-medium">Recommending on</h3>
            <div className="flex items-center justify-between rounded-lg border border-border p-4">
              <div className="flex items-center gap-3">
                <div className="rounded bg-surface-muted p-2">
                  <FileStack
                    className="h-5 w-5 text-text-muted"
                    aria-hidden="true"
                  />
                </div>
                <div>
                  <div className="font-medium">Landing pages and forms</div>
                  <div className="text-sm text-text-muted">
                    {[formsEnabled, landingPagesEnabled].filter(Boolean).length}{" "}
                    active placements
                  </div>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowPlacements((current) => !current)}
              >
                {showPlacements ? "Done" : "Edit"}
              </Button>
            </div>
            {showPlacements ? (
              <div className="grid gap-3 rounded-[10px] border border-border bg-surface-muted/40 p-4 sm:grid-cols-2">
                <Label className="flex items-center justify-between gap-3">
                  Forms
                  <Switch
                    checked={formsEnabled}
                    onCheckedChange={setFormsEnabled}
                    aria-label="Show recommendations on forms"
                  />
                </Label>
                <Label className="flex items-center justify-between gap-3">
                  Landing pages
                  <Switch
                    checked={landingPagesEnabled}
                    onCheckedChange={setLandingPagesEnabled}
                    aria-label="Show recommendations on landing pages"
                  />
                </Label>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between space-x-2">
            <div className="grid gap-1">
              <Label htmlFor="enable-default">Enable by default</Label>
              <p className="text-sm text-text-muted">
                Automatically enable recommendations on new landing pages and
                forms you create in the future.
              </p>
            </div>
            <Switch
              id="enable-default"
              checked={enableDefault}
              onCheckedChange={setEnableDefault}
            />
          </div>

          <div className="grid gap-2">
            <h3 className="font-medium">Share</h3>
            <div className="flex gap-2">
              <Input readOnly value={sharePath} className="flex-1" />
              <Button
                variant="outline"
                size="icon"
                aria-label="Copy share link"
                onClick={copyShareUrl}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-sm text-text-muted">
              Copy the URL above to share your recommendations as a standalone
              page, or as a redirect on your signup forms.
            </p>
          </div>
        </div>
        <div className="flex justify-between">
          <Button
            variant="destructive"
            disabled={!networkEnabled}
            onClick={() => setNetworkEnabled(false)}
          >
            {networkEnabled
              ? "Turn off recommendations"
              : "Recommendations off"}
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                toast.success("Recommendation settings saved locally");
                onOpenChange(false);
              }}
            >
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
