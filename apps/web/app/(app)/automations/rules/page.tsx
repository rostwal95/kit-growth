import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";

type RulesPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
  }>;
};

export default async function RulesPage({ searchParams }: RulesPageProps) {
  const { state } = await searchParams;

  if (state === "permission") {
    return (
      <PermissionDenied
        title="Rules access required"
        body="You don't have permission to manage automation rules here."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rules"
      />
      <EmptyState
        eyebrow="Automation rules"
        title="No rules yet"
        body="Create automation rules to tag and segment subscribers."
        primaryLabel="Create rule"
        secondaryLabel="View examples"
      />
    </div>
  );
}
