"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import type { Notification } from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

export default function NotificationsPopover() {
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
        if (active) setNotifications([]);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [repository]);

  const unreadNotifications = useMemo(
    () => notifications.filter((notification) => !notification.read_at),
    [notifications],
  );
  const unreadCount = unreadNotifications.length;

  const handleClearAll = async () => {
    try {
      await repository.clear();
      setNotifications((prev) =>
        prev.map((notification) => ({
          ...notification,
          read_at: new Date().toISOString(),
        })),
      );
    } catch {}
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface text-sm text-text-muted transition hover:bg-surface-muted hover:text-text focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25"
          aria-label="Notifications"
        >
          <Bell className="h-[19px] w-[19px]" />
          {unreadCount > 0 ? (
            <span className="absolute right-1.5 top-1.5 flex h-2 w-2 items-center justify-center rounded-full border-2 border-surface bg-primary">
              <span className="sr-only">{unreadCount} unread</span>
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold">Notifications</h4>
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted">{unreadCount} new</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={handleClearAll}
              disabled={notifications.length === 0}
            >
              Clear all
            </Button>
          </div>
        </div>
        <div className="mt-3 space-y-3">
          {isLoading ? (
            <div className="rounded-lg border border-border bg-surface-muted/60 px-3 py-6 text-center text-xs text-text-muted">
              Loading notifications...
            </div>
          ) : unreadNotifications.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface-muted/60 px-3 py-6 text-center text-xs text-text-muted">
              You are all caught up.
            </div>
          ) : (
            unreadNotifications.map((notification) => (
              <div
                key={notification.id}
                className="rounded-lg border border-border bg-surface px-3 py-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-text">
                      {notification.title}
                    </p>
                    <p className="text-xs text-text-muted">
                      {notification.body}
                    </p>
                  </div>
                  <span className="text-[10px] text-text-muted">New</span>
                </div>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
