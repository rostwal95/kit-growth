"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Send,
  PanelTop,
  FileText,
  Gift,
  Workflow,
  Zap,
} from "lucide-react";

const navSections = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Subscribers", href: "/grow/subscribers", icon: Users },
      { label: "Broadcasts", href: "/send/broadcasts", icon: Send },
    ],
  },
  {
    label: "Grow",
    items: [
      { label: "Landing pages", href: "/grow/landing-pages", icon: PanelTop },
      { label: "Forms", href: "/grow/forms", icon: FileText },
      { label: "Incentives", href: "/grow/incentives", icon: Gift },
    ],
  },
  {
    label: "Automations",
    items: [
      { label: "Sequences", href: "/automations/sequences", icon: Workflow },
      { label: "Rules", href: "/automations/rules", icon: Zap },
    ],
  },
];

export default function SideNav() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-64 flex-col border-r border-border bg-surface-muted px-6 py-6 lg:flex">
      <div className="flex items-baseline gap-2">
        <div className="text-2xl font-serif">Kit OS</div>
        <span className="text-xs uppercase tracking-widest text-text-muted">Creator</span>
      </div>
      <div className="mt-10 space-y-6">
        {navSections.map((section) => (
          <div key={section.label}>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-text-muted">
              {section.label}
            </div>
            <div className="mt-3 flex flex-col gap-1">
              {section.items.map((item) => {
                const isActive =
                  pathname === item.href || (pathname?.startsWith(item.href) && item.href !== "/");
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={[
                      "flex items-center gap-3 rounded-full px-3 py-2 text-sm transition",
                      isActive
                        ? "bg-surface text-text shadow-card"
                        : "text-text-muted hover:text-text",
                    ].join(" ")}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-auto rounded-2xl border border-border bg-surface px-4 py-3 text-xs text-text-muted">
        Workspace
      </div>
    </aside>
  );
}
