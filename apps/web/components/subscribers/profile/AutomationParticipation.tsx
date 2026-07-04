import { Card } from "@/components/ui/card";

type AutomationParticipationItem = {
  id: string;
  name: string;
  status?: string | null;
  step?: string | null;
};

type AutomationParticipationProps = {
  automations?: AutomationParticipationItem[];
};

const formatStatus = (status?: string | null) => {
  if (!status) return "Unknown";
  return status.charAt(0).toUpperCase() + status.slice(1);
};

export default function AutomationParticipation({ automations = [] }: AutomationParticipationProps) {
  return (
    <Card className="p-6">
      <div className="text-sm text-text-muted">Automation participation</div>
      <div className="mt-4 space-y-3">
        {automations.length === 0 ? (
          <div className="text-sm text-text-muted">No automations yet.</div>
        ) : (
          automations.map((automation) => (
            <div key={automation.id} className="rounded-2xl border border-border p-4">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">{automation.name}</div>
                <span className="rounded-full bg-surface-muted px-3 py-1 text-xs text-text-muted">
                  {formatStatus(automation.status)}
                </span>
              </div>
              <div className="mt-2 text-xs text-text-muted">
                {automation.step || "No active step yet"}
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
