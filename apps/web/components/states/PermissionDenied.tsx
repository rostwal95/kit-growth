import { Button } from "@/components/ui/button";

type PermissionDeniedProps = {
  title?: string;
  body?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
};

export default function PermissionDenied({
  title = "Access required",
  body = "You do not have permission to view this section.",
  primaryLabel = "Request access",
  secondaryLabel = "Back",
}: PermissionDeniedProps) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-10 text-center">
      <div className="text-sm text-text-muted">Permission needed</div>
      <h2 className="mt-3 text-2xl font-black tracking-tight">{title}</h2>
      <p className="mt-2 text-sm text-text-muted">{body}</p>
      <div className="mt-6 flex items-center justify-center gap-3">
        {secondaryLabel ? (
          <Button variant="outline" size="sm">
            {secondaryLabel}
          </Button>
        ) : null}
        {primaryLabel ? <Button size="sm">{primaryLabel}</Button> : null}
      </div>
    </div>
  );
}
