import Image from "next/image";
import { notFound } from "next/navigation";
import ProfileViewTracker from "@/components/profile/ProfileViewTracker";
import { resolvePublicCreatorProfile } from "@/lib/publicContent";

type PublicCreatorProfileProps = {
  params: Promise<{
    handle: string;
  }>;
};

type CreatorProfileDesign = {
  accentColor?: string;
  backgroundColor?: string;
  textColor?: string;
  buttonTextColor?: string;
  headingFont?: string;
  bodyFont?: string;
  customCss?: string;
};

type CreatorProfileLink = {
  id?: string;
  title?: string;
  url: string;
  isEnabled?: boolean;
};

type CreatorProfile = {
  displayName?: string;
  display_name?: string;
  bio?: string;
  avatarUrl?: string;
  avatar_url?: string;
  design?: CreatorProfileDesign;
  links?: unknown;
};

const isCreatorProfileLink = (value: unknown): value is CreatorProfileLink => {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<CreatorProfileLink>;
  return typeof candidate.url === "string" && candidate.url.length > 0;
};

export default async function PublicCreatorProfilePage({
  params,
}: PublicCreatorProfileProps) {
  const { handle } = await params;
  const data = await resolvePublicCreatorProfile(handle);

  if (!data) {
    notFound();
  }

  const profile = data.profile as CreatorProfile;
  const design = profile.design ?? {};
  const links = Array.isArray(profile.links)
    ? profile.links.filter(isCreatorProfileLink)
    : [];
  const accentColor = design.accentColor || "#111111";
  const backgroundColor = design.backgroundColor || "#f3f4f8";
  const buttonTextColor = design.buttonTextColor || "#FFFFFF";
  const displayName =
    profile.displayName || profile.display_name || data.name || "Creator";
  const avatarUrl = profile.avatarUrl || profile.avatar_url || "";
  const workspaceId = data.workspace_id ?? "";

  return (
    <div
      className="min-h-screen px-6 py-16"
      style={{
        color: design.textColor || "#111111",
        backgroundColor,
        fontFamily: design.bodyFont || undefined,
      }}
    >
      {design.customCss ? (
        <style dangerouslySetInnerHTML={{ __html: design.customCss }} />
      ) : null}
      <ProfileViewTracker
        workspaceId={workspaceId}
        handle={data.handle || handle}
      />
      <div className="mx-auto max-w-3xl rounded-2xl bg-white px-8 py-12 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="h-24 w-24 overflow-hidden rounded-full bg-surface-muted ring-4 ring-white shadow-sm">
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt={displayName}
                width={96}
                height={96}
                unoptimized
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm text-text-muted">
                {displayName.slice(0, 1) || "C"}
              </div>
            )}
          </div>
          <h1
            className="mt-6 text-3xl font-semibold"
            style={{ fontFamily: design.headingFont || undefined }}
          >
            {displayName}
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            @{data.handle || handle}
          </p>
          {profile.bio && (
            <p className="mt-6 text-base text-text-muted leading-relaxed">
              {profile.bio}
            </p>
          )}
        </div>

        <div className="mt-10 space-y-4">
          {links
            .filter((link) => link.isEnabled !== false)
            .map((link) => (
              <a
                key={link.id || link.url}
                href={link.url}
                className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3 text-sm font-medium text-text hover:border-text-muted transition"
                target="_blank"
                rel="noreferrer"
              >
                <span>{link.title || link.url}</span>
                <span className="text-xs text-text-muted">Visit</span>
              </a>
            ))}
        </div>

        <div className="mt-12 rounded-2xl border border-border bg-surface px-6 py-6 text-center">
          <p className="text-sm text-text-muted">Subscribe for updates</p>
          <form className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              type="email"
              placeholder="Email address"
              className="h-11 flex-1 rounded-lg border border-border bg-white px-3 text-sm outline-none"
            />
            <button
              type="button"
              className="h-11 rounded-lg px-6 text-sm font-semibold"
              style={{ backgroundColor: accentColor, color: buttonTextColor }}
            >
              Subscribe
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
