import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LandingPagePreview from "@/components/editor/LandingPagePreview";
import { extractBlockIdsFromDocument } from "@/lib/editorDocument";
import { mergePageSettings, type PageSettings } from "@/lib/draftStore";
import { resolvePublicLandingPage } from "@/lib/publicContent";
import { publicImage } from "@/lib/publicContentUrls";
import { isDemoRuntime } from "@/lib/runtime";

type PublicLandingPageProps = {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{ view?: string | string[] }>;
};

export async function generateMetadata({
  params,
}: PublicLandingPageProps): Promise<Metadata> {
  const { slug } = await params;
  const landingPage = await resolvePublicLandingPage(slug);
  if (!landingPage) {
    return {};
  }
  const settings = mergePageSettings(
    landingPage.settings as Partial<PageSettings>,
  );
  const title = settings.seo.title || landingPage.name || "Landing Page";
  const description = settings.seo.description || "";
  const image = publicImage(settings.seo.image, isDemoRuntime());
  const images = image ? [{ url: image }] : undefined;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images,
    },
  };
}

export default async function PublicLandingPage({
  params,
  searchParams,
}: PublicLandingPageProps) {
  const { slug } = await params;
  const landingPage = await resolvePublicLandingPage(slug);

  if (!landingPage) {
    notFound();
  }

  const settings = mergePageSettings(
    landingPage.settings as Partial<PageSettings>,
  );
  const blockIds = settings.editor?.blocks?.length
    ? settings.editor.blocks
    : extractBlockIdsFromDocument(landingPage.document);
  const resolvedBlocks = blockIds.length ? blockIds : ["hero", "text", "form"];
  const showThankYou =
    (await searchParams).view === "thank-you" &&
    settings.general.successAction === "redirect_thank_you" &&
    Boolean(settings.editor?.thankYouBlocks?.length);

  return (
    <div className="min-h-screen bg-bg">
      <LandingPagePreview
        name={landingPage.name}
        blockIds={resolvedBlocks}
        settings={settings}
        mode="public"
        landingPageId={landingPage.id}
        showThankYouInitially={showThankYou}
      />
    </div>
  );
}
