"use client";

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/shell/PageHeader";
import NotificationList from "@/components/notifications/NotificationList";
import { Button } from "@/components/ui/button";
import type { Notification } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const repository = useMemo(
    () => createBrowserAppServices().notifications,
    [],
  );

  useEffect(() => {
    let active = true;
    void repository
      .list()
      .then((data) => {
        if (active) setNotifications(data);
      })
      .catch(() => {
        if (active) toast.error("Notifications could not be loaded");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repository]);

  const handleClear = async () => {
    try {
      await repository.clear();
      setNotifications((prev) =>
        prev.map((item) => ({ ...item, read_at: new Date().toISOString() })),
      );
      toast.success("Notifications cleared");
    } catch {
      toast.error("Notifications could not be cleared");
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await repository.markRead(id, true);
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, read_at: new Date().toISOString() }
            : item,
        ),
      );
    } catch {
      toast.error("Notification could not be updated");
    }
  };

  const unreadCount = notifications.filter((item) => !item.read_at).length;

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Notifications"
        subtitle="Stay on top of your latest activity and updates."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleClear}
            disabled={!unreadCount}
          >
            Clear all
          </Button>
        }
      />

      {isLoading ? (
        <div className="rounded-lg border border-border bg-surface-muted px-4 py-10 text-center text-sm text-text-muted">
          Loading notifications...
        </div>
      ) : (
        <NotificationList
          notifications={notifications}
          onMarkRead={handleMarkRead}
        />
      )}
    </div>
  );
}
