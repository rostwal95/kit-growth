import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";

type CommunityPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
  }>;
};

export default async function CommunityPage({ searchParams }: CommunityPageProps) {
  const { state } = await searchParams;

  if (state === "permission") {
    return (
      <PermissionDenied
        title="Community access required"
        body="You don't have permission to access community resources here."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Community"
      />
      <EmptyState
        eyebrow="Community"
        title="No community updates"
        body="Workshops and forums will appear here."
        primaryLabel="View events"
        secondaryLabel="Browse archives"
      />
    </div>
  );
}
