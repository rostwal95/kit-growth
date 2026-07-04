import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";

type TipJarPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
  }>;
};

export default async function TipJarPage({ searchParams }: TipJarPageProps) {
  const { state } = await searchParams;

  if (state === "permission") {
    return (
      <PermissionDenied
        title="Tip jar access required"
        body="You don't have permission to manage the tip jar."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tip jar"
      />
      <EmptyState
        eyebrow="Tip jar"
        title="No tips collected yet"
        body="Enable a tip jar to let readers support you."
        primaryLabel="Enable tip jar"
        secondaryLabel="Preview share page"
      />
    </div>
  );
}
