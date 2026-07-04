import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";

type RssPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
  }>;
};

export default async function RssPage({ searchParams }: RssPageProps) {
  const { state } = await searchParams;

  if (state === "permission") {
    return (
      <PermissionDenied
        title="RSS access required"
        body="You don't have permission to set up RSS automations."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="RSS"
      />
      <EmptyState
        eyebrow="RSS automations"
        title="No RSS automations yet"
        body="Send new posts automatically to your list."
        primaryLabel="Connect RSS feed"
        secondaryLabel="Learn more"
      />
    </div>
  );
}
