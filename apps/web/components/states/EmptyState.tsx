import Link from "next/link";
import { Button } from "@/components/ui/button";

type EmptyStateProps = {
  eyebrow?: string;
  title: string;
  body?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  primaryHref?: string;
  secondaryHref?: string;
};

export default function EmptyState({
  eyebrow,
  title,
  body,
  primaryLabel,
  secondaryLabel,
  primaryHref,
  secondaryHref,
}: EmptyStateProps) {
  return (
    <div className="rounded-[10px] border border-border bg-surface p-8 text-center sm:p-10">
      {eyebrow ? (
        <div className="text-sm text-text-muted">{eyebrow}</div>
      ) : null}
      <h2 className="mt-3 font-[var(--font-display)] text-2xl font-bold tracking-[-0.03em]">
        {title}
      </h2>
      {body ? <p className="mt-2 text-sm text-text-muted">{body}</p> : null}
      {primaryLabel || secondaryLabel ? (
        <div className="mt-6 flex items-center justify-center gap-3">
          {secondaryLabel ? (
            secondaryHref ? (
              <Link href={secondaryHref}>
                <Button variant="outline" size="sm">
                  {secondaryLabel}
                </Button>
              </Link>
            ) : (
              <Button variant="outline" size="sm">
                {secondaryLabel}
              </Button>
            )
          ) : null}
          {primaryLabel ? (
            primaryHref ? (
              <Link href={primaryHref}>
                <Button size="sm">{primaryLabel}</Button>
              </Link>
            ) : (
              <Button size="sm">{primaryLabel}</Button>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
