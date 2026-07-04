import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";

type DocsPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
  }>;
};

export default async function DocsPage({ searchParams }: DocsPageProps) {
  const { state } = await searchParams;

  if (state === "permission") {
    return (
      <PermissionDenied
        title="Docs access required"
        body="You don't have permission to access documentation for this workspace."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documentation"
      />
      <EmptyState
        eyebrow="Docs"
        title="No guides available"
        body="Check back for new documentation and onboarding guides."
        primaryLabel="Browse topics"
        secondaryLabel="Contact support"
      />
    </div>
  );
}
