import GrowthCommandCenter from "@/components/growth/GrowthCommandCenter";

type InsightsPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission" | "loading" | "error" | "stale";
  }>;
};

export default async function DashboardInsightsPage({
  searchParams,
}: InsightsPageProps) {
  const { state } = await searchParams;
  return <GrowthCommandCenter forcedState={state} />;
}
