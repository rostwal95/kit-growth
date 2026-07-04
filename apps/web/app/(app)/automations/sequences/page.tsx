"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { Sequence } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function SequencesPageContent() {
  const [sequences, setSequences] = useState<Sequence[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const repository = useMemo(() => createBrowserAppServices().sequences, []);
  const searchParams = useSearchParams();
  const state = searchParams.get("state") as "empty" | "permission" | null;

  useEffect(() => {
    const loadSequences = async () => {
      try {
        const data = await repository.list();
        setSequences(data);
      } catch {
        setSequences([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadSequences();
  }, [repository]);

  if (state === "permission") {
    return (
      <PermissionDenied
        title="Sequences access required"
        body="You don't have permission to manage sequences in this workspace."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sequences"
        actions={
          <Button asChild size="sm">
            <Link href="/automations/sequences/new">Create sequence</Link>
          </Button>
        }
      />

      {isLoading ? (
        <Card className="p-6 text-sm text-text-muted">
          Loading sequences...
        </Card>
      ) : sequences.length === 0 || state === "empty" ? (
        <EmptyState
          eyebrow="Sequences"
          title="No sequences created"
          body="Automate onboarding and sales with sequences."
          primaryLabel="Create sequence"
          secondaryLabel="View examples"
          primaryHref="/automations/sequences/new"
          secondaryHref="/automations/sequences/examples"
        />
      ) : (
        <div className="space-y-4">
          {sequences.map((sequence) => (
            <Card
              key={sequence.id}
              className="flex items-center justify-between p-4"
            >
              <div>
                <div className="text-sm font-semibold text-text">
                  {sequence.name}
                </div>
                <div className="text-xs text-text-muted">
                  {sequence.status} · {sequence.steps?.length ?? 0} steps
                </div>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href={`/automations/sequences/${sequence.id}`}>View</Link>
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SequencesPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-6 text-sm text-text-muted">
          Loading sequences...
        </Card>
      }
    >
      <SequencesPageContent />
    </Suspense>
  );
}
