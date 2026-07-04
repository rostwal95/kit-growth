import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { Subscriber } from "@/lib/api";

type ProfileHeaderProps = {
  subscriber: Subscriber;
};

const formatStatus = (status?: string | null) => {
  if (!status) return "Unknown";
  return status.charAt(0).toUpperCase() + status.slice(1);
};

export default function ProfileHeader({ subscriber }: ProfileHeaderProps) {
  const name =
    subscriber.name ||
    [subscriber.first_name, subscriber.last_name]
      .filter(Boolean)
      .join(" ")
      .trim();
  const title = name || subscriber.email;
  return (
    <div className="flex flex-col gap-4 border-b border-border pb-6 md:flex-row md:items-center md:justify-between">
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">
          Subscriber
        </div>
        <h1 className="mt-2 font-[var(--font-display)] text-[32px] font-bold leading-tight tracking-[-0.035em] text-text">
          {title || "Subscriber"}
        </h1>
        <div className="mt-2 text-sm text-text-muted">{subscriber.email}</div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full border border-border px-4 py-2 text-xs text-text-muted">
          {formatStatus(subscriber.status)}
        </span>
        <Button variant="outline" size="sm" asChild>
          <Link href="/send/broadcasts/new">Send email</Link>
        </Button>
        <Button size="sm" asChild>
          <Link href="/automations/sequences">Add to sequence</Link>
        </Button>
      </div>
    </div>
  );
}
