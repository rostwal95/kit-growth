import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LandingPagePreview from "@/components/editor/LandingPagePreview";
import { extractBlockIdsFromDocument } from "@/lib/editorDocument";
import { mergePageSettings, type PageSettings } from "@/lib/draftStore";
import type { LandingPage } from "@/lib/api";
import { resolvePublicLandingPage } from "@/lib/publicContent";

type PublicLandingPageProps = {
  params: Promise<{
    slug: string;
  }>;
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
  const images = settings.seo.image ? [{ url: settings.seo.image }] : undefined;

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
}: PublicLandingPageProps) {
  const { slug } = await params;
  const landingPage: LandingPage | null = await resolvePublicLandingPage(slug);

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

  return (
    <div className="min-h-screen bg-bg">
      <LandingPagePreview
        name={landingPage.name}
        blockIds={resolvedBlocks}
        settings={settings}
        mode="public"
        landingPageId={landingPage.id}
      />
    </div>
  );
}
