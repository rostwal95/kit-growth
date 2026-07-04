import { Card } from "@/components/ui/card";

type MetricCardProps = {
  label: string;
  value: string;
  change: string;
  tone?: "success" | "warning" | "danger";
  helper?: string;
};

export default function MetricCard({
  label,
  value,
  change,
  tone = "success",
  helper,
}: MetricCardProps) {
  const toneClass =
    tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : "text-success";

  return (
    <Card className="p-5">
      <div className="text-sm text-text-muted">{label}</div>
      <div className="mt-2 text-2xl font-semibold">{value}</div>
      <div className={`mt-2 text-sm ${toneClass}`}>{change}</div>
      {helper ? <div className="mt-1 text-xs text-text-muted">{helper}</div> : null}
    </Card>
  );
}
