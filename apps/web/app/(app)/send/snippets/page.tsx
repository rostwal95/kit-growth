import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";

type SnippetsPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
  }>;
};

export default async function SnippetsPage({ searchParams }: SnippetsPageProps) {
  const { state } = await searchParams;

  if (state === "permission") {
    return (
      <PermissionDenied
        title="Snippets access required"
        body="You don't have permission to manage snippets in this workspace."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Snippets"
      />
      <EmptyState
        eyebrow="Snippets"
        title="No snippets yet"
        body="Save reusable blocks for broadcasts and sequences."
        primaryLabel="Create snippet"
        secondaryLabel="Browse examples"
        primaryHref="/send/snippets/new"
        secondaryHref="/send/snippets/examples"
      />
    </div>
  );
}
