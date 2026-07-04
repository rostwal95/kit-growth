import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";

export default function NewSnippetPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="New snippet" subtitle="Create a reusable block for your emails." />
      <EmptyState
        eyebrow="Snippets"
        title="Snippet builder coming soon"
        body="We're wiring up the editor experience."
        primaryLabel="Back to snippets"
        primaryHref="/send/snippets"
        secondaryLabel="Browse examples"
        secondaryHref="/send/snippets/examples"
      />
    </div>
  );
}
