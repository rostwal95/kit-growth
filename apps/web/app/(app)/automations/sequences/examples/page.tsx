import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";

export default function SequenceExamplesPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Sequence examples" subtitle="Browse inspiration for multi-step emails." />
      <EmptyState
        eyebrow="Sequences"
        title="No examples yet"
        body="We'll add sample sequences as the library grows."
        primaryLabel="Back to sequences"
        primaryHref="/automations/sequences"
      />
    </div>
  );
}
