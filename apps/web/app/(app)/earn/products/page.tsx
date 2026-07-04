import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";
import PermissionDenied from "@/components/states/PermissionDenied";

type ProductsPageProps = {
  searchParams: Promise<{
    state?: "empty" | "permission";
  }>;
};

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const { state } = await searchParams;

  if (state === "permission") {
    return (
      <PermissionDenied
        title="Commerce access required"
        body="You don't have permission to manage products in this workspace."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
      />
      <EmptyState
        eyebrow="Products"
        title="No purchases yet"
        body="Add a product to start generating revenue."
        primaryLabel="Add product"
        secondaryLabel="View commerce guide"
      />
    </div>
  );
}
