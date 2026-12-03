import SavedCapturePreview from "@/components/editor/SavedCapturePreview";

export default async function FormPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SavedCapturePreview key={id} id={id} kind="form" published />;
}
