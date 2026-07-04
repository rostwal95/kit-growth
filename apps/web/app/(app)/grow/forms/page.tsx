import FormsDashboard from "@/components/grow/forms/FormsDashboard";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";

type FormsPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
  }>;
};

export default async function FormsPage({ searchParams }: FormsPageProps) {
  const { state } = await searchParams;
  if (state === "permission") {
    return (
      <PermissionDenied
        title="Forms access required"
        body="You don't have permission to manage forms in this workspace."
      />
    );
  }

  if (state === "empty") {
    return (
      <EmptyState
        eyebrow="Forms"
        title="No forms yet"
        body="Create a form to start collecting subscribers."
        primaryLabel="Create form"
        secondaryLabel="Browse templates"
      />
    );
  }

  return <FormsDashboard />;
}
