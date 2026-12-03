import FormEditorShell from "@/components/editor/FormEditorShell";

type FormEditorPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    template?: string;
    format?: string;
  }>;
};

export default async function FormEditorPage({
  params,
  searchParams,
}: FormEditorPageProps) {
  const { id } = await params;
  const { template, format } = await searchParams;
  return (
    <FormEditorShell
      key={id}
      draftId={id}
      templateId={template}
      displayMode={format}
    />
  );
}
