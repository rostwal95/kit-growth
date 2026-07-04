"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { User, Globe, CreditCard, Users, Plug } from "lucide-react";

const items = [
  { title: "General", href: "/settings", icon: User },
  { title: "Domains", href: "/settings/domains", icon: Globe },
  { title: "Billing", href: "/settings/billing", icon: CreditCard },
  { title: "Team", href: "/settings/team", icon: Users },
  { title: "Integrations", href: "/settings/integrations", icon: Plug },
];

export default function SettingsNav() {
  const pathname = usePathname();

  return (
    <nav className="flex space-x-2 lg:flex-col lg:space-x-0 lg:space-y-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            "justify-start rounded-md p-2 text-sm font-medium hover:bg-surface-muted flex items-center gap-2",
            pathname === item.href
              ? "bg-surface-muted text-text"
              : "text-text-muted hover:text-text"
          )}
        >
          <item.icon className="h-4 w-4" />
          {item.title}
        </Link>
      ))}
    </nav>
  );
}
