import WizardHeader from "@/components/grow/wizard/WizardHeader";
import CaptureTypeCard from "@/components/grow/wizard/CaptureTypeCard";
import DisplayFormatTile from "@/components/grow/wizard/DisplayFormatTile";
import TemplatePickerStep from "@/components/grow/wizard/TemplatePickerStep";

type CaptureTypeWizardPageProps = {
  searchParams: Promise<{
    type?: string;
    template?: string;
  }>;
};

export default async function CaptureTypeWizardPage({ searchParams }: CaptureTypeWizardPageProps) {
  const { type, template } = await searchParams;
  const selectedType = type === "form" ? "form" : "landing";
  const templateParam = template;
  const buildHref = (type: "landing" | "form") => {
    const params = new URLSearchParams();
    params.set("type", type);
    if (templateParam) {
      params.set("template", templateParam);
    }
    return `/grow/landing-pages/new?${params.toString()}`;
  };

  return (
    <div className="space-y-8">
      <WizardHeader
        title="Choose your capture type"
        subtitle="Start with a landing page or form, then pick a template."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <CaptureTypeCard
          title="Landing page"
          description="A full-page experience designed to tell a story and convert."
          selected={selectedType === "landing"}
          href={buildHref("landing")}
        />
        <CaptureTypeCard
          title="Form"
          description="An embedded or popup capture for your existing pages."
          selected={selectedType === "form"}
          href={buildHref("form")}
        />
      </div>
      {selectedType === "form" ? (
        <div>
          <div className="text-sm text-text-muted">Form display format</div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <DisplayFormatTile title="Inline" description="Embed in your content." />
            <DisplayFormatTile title="Popup" description="Trigger on intent or delay." />
            <DisplayFormatTile title="Slide-in" description="Dock to the screen edge." />
            <DisplayFormatTile title="Full screen" description="Take over the screen." />
          </div>
        </div>
      ) : null}
      <TemplatePickerStep />
    </div>
  );
}
