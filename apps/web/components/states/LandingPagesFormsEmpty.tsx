import { Button } from "@/components/ui/button";

export default function LandingPagesFormsEmpty() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-10 text-center">
      <div className="text-sm text-text-muted">Landing pages & forms</div>
      <h2 className="mt-3 text-2xl font-black tracking-tight">No landing pages or forms</h2>
      <p className="mt-2 text-sm text-text-muted">Choose a template to get started.</p>
      <div className="mt-6 flex items-center justify-center gap-3">
        <Button variant="outline" size="sm">
          Browse templates
        </Button>
        <Button size="sm">Create new</Button>
      </div>
    </div>
  );
}
