import SavedCapturePreview from "@/components/editor/SavedCapturePreview";

export default async function LandingPagePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ published?: string }>;
}) {
  const [{ id }, { published }] = await Promise.all([params, searchParams]);
  return (
    <SavedCapturePreview
      key={`${id}:${published}`}
      id={id}
      kind="landing"
      published={published === "1"}
    />
  );
}
