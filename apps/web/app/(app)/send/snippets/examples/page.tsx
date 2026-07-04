import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";

export default function SnippetExamplesPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Snippet examples" subtitle="Browse reusable email blocks." />
      <EmptyState
        eyebrow="Snippets"
        title="No examples yet"
        body="We'll add sample snippets as the library grows."
        primaryLabel="Back to snippets"
        primaryHref="/send/snippets"
      />
    </div>
  );
}
