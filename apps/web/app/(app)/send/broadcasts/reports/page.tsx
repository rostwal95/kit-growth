import PageHeader from "@/components/shell/PageHeader";

export default function BroadcastReportsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Broadcast Reports"
        subtitle="Analyze the performance of your sent broadcasts."
      />
      <div className="rounded-lg border border-dashed p-12 text-center">
        <p className="text-muted-foreground">Reports content coming soon.</p>
      </div>
    </div>
  );
}
