import { User } from "lucide-react";
import { Subscriber } from "@/lib/api";

type RecentSubscribersListProps = {
  subscribers: Subscriber[];
};

const colors = [
  "bg-blue-100 text-blue-600",
  "bg-green-100 text-green-600",
  "bg-purple-100 text-purple-600",
  "bg-orange-100 text-orange-600",
  "bg-red-100 text-red-600",
  "bg-yellow-100 text-yellow-600",
];

const getInitials = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() || "";
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
};

export default function RecentSubscribersList({ subscribers }: RecentSubscribersListProps) {
  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <div className="mb-4">
        <h3 className="font-semibold text-text">Most recent subscribers</h3>
      </div>
      <div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {subscribers.length === 0 && (
            <div className="text-sm text-text-muted">No subscribers yet.</div>
          )}
          {subscribers.map((subscriber, i) => {
            const name = subscriber.name || subscriber.email;
            const initial = name ? getInitials(name) : "";
            const sourceLabel = subscriber.signup_source || "Unknown source";
            return (
              <div key={subscriber.id} className="flex items-center gap-3">
                {initial ? (
                  <div className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium ${colors[i % colors.length]}`}>
                    {initial}
                  </div>
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-text-muted">
                    <User className="h-5 w-5" />
                  </div>
                )}
                <div>
                  <div className="text-sm font-medium text-text">{name || "Unnamed subscriber"}</div>
                  <div className="mt-1 text-xs text-text-muted">{sourceLabel}</div>
                </div>
              </div>
            );
          })}
      </div>
      </div>
    </div>
  );
}
