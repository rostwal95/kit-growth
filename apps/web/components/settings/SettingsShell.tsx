"use client";

import type { ReactNode } from "react";
import SettingsNav from "@/components/settings/SettingsNav";

type SettingsShellProps = {
  children: ReactNode;
};

export default function SettingsShell({ children }: SettingsShellProps) {
  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr] items-start">
      <aside className="w-full lg:sticky lg:top-24">
        <SettingsNav />
      </aside>
      <div className="flex-1 space-y-8">{children}</div>
    </div>
  );
}
