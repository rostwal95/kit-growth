import { Card } from "@/components/ui/card";

type CustomFieldsPanelProps = {
  fields?: Record<string, unknown> | null;
};

const formatValue = (value: unknown) => {
  if (value == null) {
    return "—";
  }
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  return JSON.stringify(value);
};

export default function CustomFieldsPanel({ fields }: CustomFieldsPanelProps) {
  const entries = Object.entries(fields ?? {})
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([label, value]) => ({
      label,
      value: formatValue(value),
    }));

  return (
    <Card className="p-6">
      <div className="text-sm text-text-muted">Custom fields</div>
      {entries.length === 0 ? (
        <div className="mt-4 text-sm text-text-muted">No custom fields yet.</div>
      ) : (
        <div className="mt-4 space-y-3 text-sm">
          {entries.map((field) => (
            <div key={field.label} className="flex items-center justify-between">
              <span className="text-text-muted">{field.label}</span>
              <span className="font-medium">{field.value}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
