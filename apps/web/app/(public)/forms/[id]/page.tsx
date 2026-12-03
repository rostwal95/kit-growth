import { notFound } from "next/navigation";
import PublicForm from "@/components/forms/PublicForm";
import { mergePageSettings, type PageSettings } from "@/lib/draftStore";
import { resolvePublicForm } from "@/lib/publicContent";

type PublicFormPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function PublicFormPage({ params }: PublicFormPageProps) {
  const { id } = await params;
  const form = await resolvePublicForm(id);
  if (!form) {
    notFound();
  }

  const settings = mergePageSettings(form.settings as Partial<PageSettings>);

  return (
    <div className="min-h-screen bg-bg px-6 py-12">
      <div className="mx-auto max-w-xl space-y-8">
        <PublicForm form={form} settings={settings} />
      </div>
    </div>
  );
}
