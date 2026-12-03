import type { CreatorProfileData, Form, LandingPage } from "@/lib/api";
import { api } from "@/lib/api";
import { createDemoSeed } from "@/lib/demo/seed";
import { isDemoRuntime } from "@/lib/runtime";

export const resolvePublicCreatorProfile = async (
  handle: string,
): Promise<CreatorProfileData | null> => {
  if (isDemoRuntime()) {
    const seed = createDemoSeed();
    if (seed.creatorProfile.handle !== handle) return null;

    return seed.creatorProfile;
  }

  try {
    return await api.getPublicCreatorProfile(handle);
  } catch {
    return null;
  }
};

export const resolvePublicLandingPage = async (
  slug: string,
): Promise<Omit<LandingPage, "workspace_id"> | null> => {
  if (isDemoRuntime()) {
    return (
      createDemoSeed().landingPages.find(
        (landingPage) =>
          landingPage.slug === slug && landingPage.status === "published",
      ) ?? null
    );
  }

  try {
    return await api.getPublicLandingPage(slug);
  } catch {
    return null;
  }
};

export const resolvePublicForm = async (
  id: string,
): Promise<Omit<Form, "workspace_id"> | null> => {
  if (isDemoRuntime()) {
    return (
      createDemoSeed().forms.find(
        (form) => form.id === id && form.status === "published",
      ) ?? null
    );
  }

  try {
    return await api.getPublicForm(id);
  } catch {
    return null;
  }
};
