"use client";

import { useEffect, useMemo, useState, use } from "react";
import Link from "next/link";
import PageHeader from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { Sequence } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

type SequenceDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default function SequenceDetailPage({
  params,
}: SequenceDetailPageProps) {
  const { id } = use(params);
  const [sequence, setSequence] = useState<Sequence | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const repository = useMemo(() => createBrowserAppServices().sequences, []);

  useEffect(() => {
    const loadSequence = async () => {
      try {
        const data = await repository.get(id);
        setSequence(data);
      } catch {
        setSequence(null);
      } finally {
        setIsLoading(false);
      }
    };

    void loadSequence();
  }, [id, repository]);

  if (isLoading) {
    return (
      <Card className="p-6 text-sm text-text-muted">Loading sequence...</Card>
    );
  }

  if (!sequence) {
    return (
      <Card className="p-6 text-sm text-text-muted">
        Sequence not found.{" "}
        <Link href="/automations/sequences" className="underline">
          Back to sequences
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={sequence.name}
        subtitle={`Status: ${sequence.status}`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/automations/sequences">Back to sequences</Link>
          </Button>
        }
      />

      <div className="space-y-4">
        {sequence.steps && sequence.steps.length > 0 ? (
          sequence.steps.map((step) => (
            <Card
              key={`${sequence.id}-${step.id ?? step.position}`}
              className="p-4 space-y-1"
            >
              <div className="text-sm font-semibold text-text">
                Step {step.position}: {step.subject || "Untitled email"}
              </div>
              <div className="text-xs text-text-muted">
                Send after {step.delay_days} day(s)
              </div>
            </Card>
          ))
        ) : (
          <Card className="p-4 text-sm text-text-muted">No steps yet.</Card>
        )}
      </div>
    </div>
  );
}
