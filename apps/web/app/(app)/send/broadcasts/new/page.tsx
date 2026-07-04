"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createBrowserAppServices } from "@/lib/services/browser";

export default function NewBroadcastPage() {
  const router = useRouter();
  const repository = useMemo(() => createBrowserAppServices().broadcasts, []);
  const hasCreated = useRef(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (hasCreated.current) return;
    hasCreated.current = true;

    const createBroadcast = async () => {
      try {
        const broadcast = await repository.create({
          name: "Untitled Broadcast",
          subject: "",
          status: "draft",
          document: { type: "doc", content: [] },
        });
        router.replace(`/send/broadcasts/${broadcast.id}/edit`);
      } catch {
        setError(true);
      }
    };

    void createBroadcast();
  }, [repository, router]);

  if (error) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
        <CircleAlert className="size-8 text-warning" aria-hidden="true" />
        <h1 className="mt-4 text-lg font-semibold">
          Draft could not be created
        </h1>
        <p className="mt-2 max-w-sm text-sm text-text-muted">
          Return to broadcasts and try again. No external request was made in
          the public demo.
        </p>
        <Button
          className="mt-5"
          variant="outline"
          onClick={() => router.replace("/send/broadcasts")}
        >
          Back to broadcasts
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-[50vh] w-full items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Creating broadcast…</p>
      </div>
    </div>
  );
}
