import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import PublicForm from "@/components/forms/PublicForm";
import { mergePageSettings, type PageSettings } from "@/lib/draftStore";
import type { Form } from "@/lib/api";
import { resolvePublicForm } from "@/lib/publicContent";
import { getServerApi } from "@/lib/serverApi";

type PublicFormPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function PublicFormPage({ params }: PublicFormPageProps) {
  const { id } = await params;
  let form: Form | null = await resolvePublicForm(id);

  if (!form) {
    const cookieStore = await cookies();
    const userId = cookieStore.get("kit.userId")?.value;
    if (userId) {
      try {
        const serverApi = await getServerApi();
        form = await serverApi.getForm(id);
      } catch {
        form = null;
      }
    }
  }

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
