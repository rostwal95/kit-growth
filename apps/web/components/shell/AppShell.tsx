import type { ReactNode } from "react";
import TopNav from "@/components/shell/TopNav";
import ApiStatusBanner from "@/components/shell/ApiStatusBanner";
import AuthGuard from "@/components/auth/AuthGuard";
import DemoModeBanner from "@/components/demo/DemoModeBanner";
import DemoTopNav from "@/components/demo/DemoTopNav";
import { isDemoRuntime } from "@/lib/runtime";

export default function AppShell({ children }: { children: ReactNode }) {
  const demoRuntime = isDemoRuntime();

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <a
        href="#main-content"
        className="fixed left-4 top-3 z-[100] -translate-y-20 rounded-lg bg-text px-4 py-2 text-sm font-semibold text-bg shadow-lg transition-transform focus:translate-y-0 focus:outline-none focus:ring-3 focus:ring-brand/40"
      >
        Skip to content
      </a>
      <AuthGuard />
      {demoRuntime ? <DemoTopNav /> : <TopNav />}
      {demoRuntime ? <DemoModeBanner /> : <ApiStatusBanner />}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-16 pt-8 outline-none sm:px-6 lg:px-8"
      >
        {children}
      </main>
    </div>
  );
}
