"use client";

import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import type { Notification } from "@/lib/api";

type NotificationRowProps = {
  notification: Notification;
  onMarkRead?: (id: string) => void;
};

const formatTime = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDistanceToNow(date, { addSuffix: true });
};

export default function NotificationRow({
  notification,
  onMarkRead,
}: NotificationRowProps) {
  const isUnread = !notification.read_at;
  const className = cn(
    "w-full rounded-lg border border-border bg-surface px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
    isUnread ? "shadow-card" : "opacity-80",
    onMarkRead && "hover:bg-surface-muted/45",
  );
  const content = (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          {isUnread ? (
            <span
              className="size-2 rounded-full bg-success"
              aria-label="Unread"
            />
          ) : null}
          <p className="text-sm font-medium text-text">{notification.title}</p>
        </div>
        {notification.body ? (
          <p className="text-xs text-text-muted">{notification.body}</p>
        ) : null}
      </div>
      <span className="text-[11px] text-text-muted">
        {formatTime(notification.created_at)}
      </span>
    </div>
  );

  if (onMarkRead) {
    return (
      <button
        type="button"
        className={className}
        onClick={() => onMarkRead(notification.id)}
        disabled={!isUnread}
      >
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}
