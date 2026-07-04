"use client";

import { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import SharePanel from "@/components/share/SharePanel";
import CopyField from "@/components/share/CopyField";

type EmbedDialogProps = {
  trigger: ReactNode;
  shareUrl?: string | null;
  embedCode?: string | null;
};

export default function EmbedDialog({ trigger, shareUrl, embedCode }: EmbedDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Share & embed</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="share" className="space-y-4">
          <TabsList>
            <TabsTrigger value="share">Share link</TabsTrigger>
            <TabsTrigger value="embed">Embed</TabsTrigger>
          </TabsList>
          <TabsContent value="share">
            <SharePanel shareUrl={shareUrl} />
          </TabsContent>
          <TabsContent value="embed">
            <CopyField
              label="Embed code"
              value={embedCode}
              placeholder="Publish to generate embed code."
              multiline
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
