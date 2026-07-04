import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";

type PayoutsPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
  }>;
};

export default async function PayoutsPage({ searchParams }: PayoutsPageProps) {
  const { state } = await searchParams;

  if (state === "permission") {
    return (
      <PermissionDenied
        title="Payouts access required"
        body="You don't have permission to view payouts for this workspace."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payouts"
      />
      <EmptyState
        eyebrow="Payouts"
        title="No payouts yet"
        body="Set up a product to start earning."
        primaryLabel="Add product"
        secondaryLabel="Learn about payouts"
      />
    </div>
  );
}
