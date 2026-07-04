import PageHeader from "@/components/shell/PageHeader";
import EmptyState from "@/components/states/EmptyState";

export default function FormReportsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Form reports" subtitle="Track submissions, conversion, and growth." />
      <EmptyState
        eyebrow="Forms"
        title="Reports coming soon"
        body="We'll surface form-level insights here."
        primaryLabel="Back to forms"
        primaryHref="/grow/forms"
      />
    </div>
  );
}
