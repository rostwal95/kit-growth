import GrowLandingPagesDashboard from "@/components/grow/GrowLandingPagesDashboard";
import LandingPagesFormsLoading from "@/components/states/LandingPagesFormsLoading";
import LandingPagesFormsEmpty from "@/components/states/LandingPagesFormsEmpty";
import LandingPagesFormsError from "@/components/states/LandingPagesFormsError";

type GrowLandingPagesPageProps = {
  searchParams: Promise<{
    state?: "loading" | "empty" | "error";
  }>;
};

export default async function GrowLandingPagesPage({ searchParams }: GrowLandingPagesPageProps) {
  const { state } = await searchParams;

  if (state === "loading") {
    return <LandingPagesFormsLoading />;
  }

  if (state === "empty") {
    return <LandingPagesFormsEmpty />;
  }

  if (state === "error") {
    return <LandingPagesFormsError />;
  }

  return <GrowLandingPagesDashboard />;
}
