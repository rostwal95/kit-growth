import { Card } from "@/components/ui/card";
import type { Subscriber } from "@/lib/api";

type ProfileCardProps = {
  subscriber: Subscriber;
};

const formatDate = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
};

const formatStatus = (status?: string | null) => {
  if (!status) return "—";
  return status.charAt(0).toUpperCase() + status.slice(1);
};

export default function ProfileCard({ subscriber }: ProfileCardProps) {
  const customFields = (subscriber.custom_fields ?? {}) as Record<string, unknown>;
  const location = typeof customFields.location === "string" ? customFields.location : null;
  const consent = typeof customFields.consent === "string" ? customFields.consent : null;

  const details = [
    location ? { label: "Location", value: location } : null,
    { label: "Joined", value: formatDate(subscriber.created_at) },
    { label: "Source", value: subscriber.signup_source || "—" },
    { label: "Status", value: formatStatus(subscriber.status) },
    consent ? { label: "Consent", value: consent } : null,
  ].filter(Boolean) as Array<{ label: string; value: string }>;

  return (
    <Card className="p-6">
      <div className="text-sm text-text-muted">Profile details</div>
      {details.length === 0 ? (
        <div className="mt-4 text-sm text-text-muted">No profile details yet.</div>
      ) : (
        <div className="mt-4 space-y-3">
          {details.map((detail) => (
            <div key={detail.label} className="flex items-center justify-between text-sm">
              <span className="text-text-muted">{detail.label}</span>
              <span className="font-medium">{detail.value}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
