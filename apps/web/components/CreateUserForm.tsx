"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import type { Subscriber } from "@/lib/api";
import { api } from "@/lib/api";

type ResultState =
  | { type: "success"; subscriber: Subscriber; created?: boolean }
  | { type: "error"; message: string; status?: number }
  | null;

export default function CreateUserForm() {
  const [email, setEmail] = useState("dev@example.test");
  const [name, setName] = useState("Dev");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ResultState>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setResult(null);

    try {
      const response = await api.createSubscriber({ email, name });
      toast.success("Subscriber added");
      setResult({
        type: "success",
        subscriber: response.subscriber,
        created: response.meta?.created,
      });
    } catch (err) {
      toast.error("An error occurred");
      const error = err as Error & { status?: number; payload?: unknown };
      setResult({
        type: "error",
        message: error.message,
        status: error.status,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="John Doe"
          />
        </div>

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Creating..." : "Create Subscriber"}
        </Button>
      </form>

      {result?.type === "success" ? (
        <div className="mt-4 rounded-xl border border-border bg-surface-muted p-4">
          <div className="text-sm font-semibold text-text">
            Subscriber added
          </div>
          <div className="mt-1 text-xs text-text-muted">
            {result.created ? "New subscriber created." : "Subscriber updated."}
          </div>
          <div className="mt-3 grid gap-2 text-xs text-text-muted">
            <div className="flex items-center justify-between gap-4">
              <span>Email</span>
              <span className="text-text">{result.subscriber.email}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span>Status</span>
              <span className="text-text capitalize">
                {result.subscriber.status}
              </span>
            </div>
          </div>
        </div>
      ) : null}
      {result?.type === "error" ? (
        <div className="mt-4 rounded-xl border border-border bg-red-50 p-4 text-xs text-red-700">
          <div className="font-semibold">Could not add subscriber</div>
          <div className="mt-1">{result.message}</div>
          {typeof result.status === "number" ? (
            <div className="mt-1">Status: {result.status}</div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
