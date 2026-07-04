import { Button } from "@/components/ui/button";

type WizardHeaderProps = {
  title: string;
  subtitle: string;
};

export default function WizardHeader({ title, subtitle }: WizardHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-border pb-6 md:flex-row md:items-center md:justify-between">
      <div>
        <div className="text-xs uppercase tracking-[0.2em] text-text-muted">
          New capture
        </div>
        <h1 className="mt-2 text-3xl font-serif">{title}</h1>
        <p className="mt-2 text-sm text-text-muted">{subtitle}</p>
      </div>
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm">
          Cancel
        </Button>
        <Button size="sm">Continue</Button>
      </div>
    </div>
  );
}
