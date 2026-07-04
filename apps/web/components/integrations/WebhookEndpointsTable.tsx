"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { MoreHorizontal, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import type { WebhookEndpoint } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

export default function WebhookEndpointsTable() {
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newUrl, setNewUrl] = useState("");
  const [newEvents, setNewEvents] = useState(
    "subscriber.created,purchase.created",
  );
  const [isSaving, setIsSaving] = useState(false);
  const services = useMemo(() => createBrowserAppServices(), []);
  const repository = services.webhookEndpoints;

  const loadEndpoints = useCallback(async () => {
    try {
      const data = await repository.list();
      setEndpoints(data);
    } catch {
      setEndpoints([]);
    }
  }, [repository]);

  useEffect(() => {
    let active = true;
    void repository
      .list()
      .then((data) => {
        if (active) setEndpoints(data);
      })
      .catch(() => {
        if (active) setEndpoints([]);
      });
    return () => {
      active = false;
    };
  }, [repository]);

  const parsedEvents = useMemo(
    () =>
      newEvents
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    [newEvents],
  );

  const handleCreate = async () => {
    if (!newUrl.trim()) {
      toast.error("Enter a webhook URL");
      return;
    }
    setIsSaving(true);
    try {
      await repository.create({
        url: newUrl.trim(),
        events: parsedEvents.length ? parsedEvents : ["subscriber.created"],
      });
      toast.success("Webhook endpoint added");
      setIsDialogOpen(false);
      setNewUrl("");
      await loadEndpoints();
    } catch {
      toast.error("Failed to create webhook endpoint");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await repository.delete(id);
      setEndpoints((prev) => prev.filter((endpoint) => endpoint.id !== id));
      toast.success("Webhook endpoint removed");
    } catch {
      toast.error("Failed to delete webhook endpoint");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Webhook endpoints</h2>
        <Button size="sm" onClick={() => setIsDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add endpoint
        </Button>
      </div>

      <div className="rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>URL</TableHead>
              <TableHead>Events</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last Delivery</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {endpoints.map((webhook) => (
              <TableRow key={webhook.id}>
                <TableCell className="font-mono text-xs">
                  {webhook.url}
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    {webhook.events.map((e) => (
                      <Badge key={e} variant="outline" className="text-xs">
                        {e}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant="secondary"
                    className="border border-success-border bg-success-soft text-success hover:bg-success-soft"
                  >
                    {webhook.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-text-muted">
                  {webhook.created_at ?? "—"}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Actions for ${webhook.url}`}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        className="text-danger"
                        onClick={() => handleDelete(webhook.id)}
                      >
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
            {endpoints.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-6 text-center text-sm text-text-muted"
                >
                  No webhook endpoints configured yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add webhook endpoint</DialogTitle>
            <DialogDescription>
              {services.runtime === "demo"
                ? "Save a simulated endpoint locally. The public demo never sends a network request."
                : "Use a URL that can receive JSON POST requests."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="webhook-url">Webhook URL</Label>
              <Input
                id="webhook-url"
                placeholder="https://example.com/webhooks/kit"
                value={newUrl}
                onChange={(event) => setNewUrl(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="webhook-events">Events (comma separated)</Label>
              <Input
                id="webhook-events"
                placeholder="subscriber.created,purchase.created"
                value={newEvents}
                onChange={(event) => setNewEvents(event.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSaving}>
              {isSaving
                ? "Saving…"
                : services.runtime === "demo"
                  ? "Add simulated endpoint"
                  : "Add endpoint"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
