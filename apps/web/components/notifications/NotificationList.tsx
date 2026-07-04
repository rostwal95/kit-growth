"use client";

import NotificationRow from "@/components/notifications/NotificationRow";
import NotificationsEmpty from "@/components/notifications/NotificationsEmpty";
import type { Notification } from "@/lib/api";

type NotificationListProps = {
  notifications: Notification[];
  onMarkRead?: (id: string) => void;
};

export default function NotificationList({ notifications, onMarkRead }: NotificationListProps) {
  if (!notifications.length) {
    return <NotificationsEmpty />;
  }

  return (
    <div className="space-y-3">
      {notifications.map((notification) => (
        <NotificationRow
          key={notification.id}
          notification={notification}
          onMarkRead={onMarkRead}
        />
      ))}
    </div>
  );
}
