import LandingPageEditorShell from "@/components/editor/LandingPageEditorShell";

type LandingPageEditorPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    template?: string;
  }>;
};

export default async function LandingPageEditorPage({
  params,
  searchParams,
}: LandingPageEditorPageProps) {
  const { id } = await params;
  const { template } = await searchParams;
  return (
    <LandingPageEditorShell
      draftId={id}
      templateId={template}
    />
  );
}
