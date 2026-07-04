import { Button } from "@/components/ui/button";

export default function LandingPagesFormsError() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-10 text-center">
      <div className="text-sm text-text-muted">Something went wrong</div>
      <h2 className="mt-3 text-2xl font-serif">Could not load your pages</h2>
      <p className="mt-2 text-sm text-text-muted">
        We could not load pages and forms. Try again.
      </p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <Button variant="outline" size="sm">
          Back to dashboard
        </Button>
        <Button size="sm">Retry</Button>
      </div>
    </div>
  );
}
