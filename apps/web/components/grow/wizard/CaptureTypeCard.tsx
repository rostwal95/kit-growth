import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";

type CaptureTypeCardProps = {
  title: string;
  description: string;
  selected?: boolean;
  href?: string;
  icon?: ReactNode;
};

export default function CaptureTypeCard({
  title,
  description,
  selected = false,
  href,
  icon,
}: CaptureTypeCardProps) {
  const content = (
    <Card
      className={`flex min-h-64 flex-col p-6 transition-colors ${
        selected
          ? "border-brand ring-2 ring-brand/20"
          : "hover:border-text-muted/60"
      }`}
    >
      <div className="flex size-11 items-center justify-center rounded-lg border border-border bg-surface-muted text-primary">
        {icon}
      </div>
      <div className="mt-6 flex flex-1 flex-col">
        <h2 className="font-[var(--font-display)] text-xl font-bold tracking-[-0.025em]">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-text-muted">{description}</p>
        <div className="mt-auto flex items-center justify-between pt-6 text-sm font-semibold text-primary">
          <span>Choose {title.toLowerCase()}</span>
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </div>
      </div>
    </Card>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="group block rounded-[10px] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/30"
      >
        {content}
      </Link>
    );
  }

  return content;
}
