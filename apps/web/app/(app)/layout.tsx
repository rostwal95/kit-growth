import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AppShell from "@/components/shell/AppShell";
import { isDemoRuntime } from "@/lib/runtime";

export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!isDemoRuntime()) {
    const cookieStore = await cookies();
    const userId = cookieStore.get("kit.userId")?.value;
    if (!userId) redirect("/signup");
  }
  return <AppShell>{children}</AppShell>;
}
