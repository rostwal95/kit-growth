"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

export default function NewSequencePage() {
  const router = useRouter();
  const repository = useMemo(() => createBrowserAppServices().sequences, []);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [delayDays, setDelayDays] = useState("0");
  const [isSaving, setIsSaving] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) {
      toast.error("Enter a sequence name");
      return;
    }
    setIsSaving(true);
    try {
      const sequence = await repository.create({
        name: name.trim(),
        status: "draft",
        steps: [
          {
            position: 1,
            delay_days: Number.parseInt(delayDays || "0", 10) || 0,
            subject: subject.trim(),
            document: {},
          },
        ],
      });
      toast.success("Sequence created");
      router.push(`/automations/sequences/${sequence.id}`);
    } catch {
      toast.error("Failed to create sequence");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="New sequence"
        subtitle="Build a multi-email automation."
      />
      <Card className="p-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="sequence-name">Sequence name</Label>
          <Input
            id="sequence-name"
            placeholder="Welcome series"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sequence-subject">First email subject</Label>
          <Input
            id="sequence-subject"
            placeholder="Welcome to the list"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sequence-delay">Delay (days)</Label>
          <Input
            id="sequence-delay"
            type="number"
            min="0"
            value={delayDays}
            onChange={(event) => setDelayDays(event.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => router.push("/automations/sequences")}
          >
            Cancel
          </Button>
          <Button onClick={handleCreate} disabled={isSaving}>
            {isSaving ? "Creating..." : "Create sequence"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
