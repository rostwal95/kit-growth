import { Button } from "@/components/ui/button";
import PageHeader from "@/components/shell/PageHeader";
import IncentiveOverview from "@/components/grow/incentives/IncentiveOverview";
import IncentivesTable from "@/components/grow/incentives/IncentivesTable";
import IncentiveEmailDialog from "@/components/settings/IncentiveEmailDialog";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";

type IncentivesPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
  }>;
};

export default async function IncentivesPage({ searchParams }: IncentivesPageProps) {
  const { state } = await searchParams;
  const incentives: Array<{
    id: string;
    name: string;
    status?: string | null;
    conversion_rate?: number | null;
    reward?: string | null;
    updated_at?: string | null;
  }> = [];

  if (state === "permission") {
    return (
      <PermissionDenied
        title="Incentives access required"
        body="You don't have permission to manage incentives in this workspace."
      />
    );
  }

  if (state === "empty") {
    return (
      <EmptyState
        eyebrow="Incentives"
        title="No incentives yet"
        body="Create a lead magnet or reward to increase opt-ins."
        primaryLabel="Create incentive"
        secondaryLabel="Browse examples"
      />
    );
  }

  if (incentives.length === 0) {
    return (
      <div className="space-y-8">
        <PageHeader
          title="Incentives"
          subtitle="Offer lead magnets and rewards to increase opt-ins."
          actions={
            <>
              <Button variant="outline" size="sm">
                View reports
              </Button>
              <IncentiveEmailDialog />
              <Button size="sm">Create incentive</Button>
            </>
          }
        />
        <EmptyState
          eyebrow="Incentives"
          title="No incentives yet"
          body="Create a lead magnet or reward to increase opt-ins."
          primaryLabel="Create incentive"
          secondaryLabel="Browse examples"
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Incentives"
        subtitle="Offer lead magnets and rewards to increase opt-ins."
        actions={
          <>
            <Button variant="outline" size="sm">
              View reports
            </Button>
            <IncentiveEmailDialog />
            <Button size="sm">Create incentive</Button>
          </>
        }
      />
      <IncentiveOverview items={incentives} />
      <IncentivesTable items={incentives} />
    </div>
  );
}
