import type { ReactNode } from "react";
import Link from "next/link";

type Breadcrumb = {
  label: string;
  href?: string;
  icon?: ReactNode;
};

export default function Breadcrumbs({ items }: { items: Breadcrumb[] }) {
  return (
    <nav className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        const content = (
          <span className={isLast ? "text-text" : "text-text-muted"}>
            {item.icon ? <span className="mr-1 inline-flex">{item.icon}</span> : null}
            {item.label}
          </span>
        );

        return (
          <span key={`${item.label}-${index}`} className="flex items-center gap-2">
            {item.href && !isLast ? <Link href={item.href}>{content}</Link> : content}
            {isLast ? null : <span className="text-text-muted">/</span>}
          </span>
        );
      })}
    </nav>
  );
}
