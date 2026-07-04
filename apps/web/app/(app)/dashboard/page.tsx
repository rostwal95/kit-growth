import DemoDashboard from "@/components/demo/DemoDashboard";
import ApiDashboard from "@/components/dashboard/ApiDashboard";
import DashboardLoading from "@/components/states/DashboardLoading";
import DashboardEmpty from "@/components/states/DashboardEmpty";
import DashboardError from "@/components/states/DashboardError";
import PermissionDenied from "@/components/states/PermissionDenied";
import { isDemoRuntime } from "@/lib/runtime";

type DashboardPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission" | "loading" | "error";
  }>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const { state } = await searchParams;

  if (state === "loading") return <DashboardLoading />;
  if (state === "empty") return <DashboardEmpty />;
  if (state === "error") return <DashboardError />;
  if (state === "permission") {
    return (
      <PermissionDenied
        title="Dashboard access required"
        body="You don't have permission to view analytics for this workspace."
        primaryLabel="Request access"
        secondaryLabel="Back to home"
      />
    );
  }

  if (isDemoRuntime()) return <DemoDashboard />;
  return <ApiDashboard />;
}
