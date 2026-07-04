"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  User,
  Layout,
  Palette,
  Globe,
  Plus,
  GripVertical,
  Trash2,
  Monitor,
  Smartphone,
  ChevronDown,
  ChevronUp,
  BarChart2,
  Cloud,
  ArrowUpRight,
  Pencil,
  Menu,
  Mail,
  ShoppingBag,
  Link as LinkIcon,
  FileText,
  Settings,
  ArrowLeft,
  Download,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { getStoredUserEmail, getStoredUserName } from "@/lib/api";
import { FONT_FAMILIES } from "@/lib/fonts";
import { createBrowserAppServices } from "@/lib/services/browser";
import { toast } from "sonner";
type Link = {
  id: string;
  title: string;
  url: string;
  isEnabled: boolean;
};

type DesignSettings = {
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  buttonTextColor: string;
  headingFont: string;
  headingWeight: string;
  headingLineHeight: number;
  bodyFont: string;
  bodyWeight: string;
  bodyLineHeight: number;
  customCss: string;
};

type NavigationSettings = {
  showProducts: boolean;
  showPosts: boolean;
  showLinks: boolean;
  showRecommendations: boolean;
};

type PostsSettings = {
  enabled: boolean;
  featuredPost: "newest" | "selected";
  visibility: "anyone" | "subscribers";
};

type Product = {
  id: string;
  name: string;
  price: number;
  isEnabled: boolean;
};

type ProductsSettings = {
  enabled: boolean;
  products: Product[];
};

type Creator = {
  id: string;
  name: string;
  bio: string;
  avatarUrl: string;
  isEnabled: boolean;
};

type RecommendationsSettings = {
  enabled: boolean;
  creators: Creator[];
};

type SignupSettings = {
  sendConfirmationEmail: boolean;
  redirectType: "url" | "download";
  redirectUrl: string;
  autoConfirm: boolean;
};

type ProfileData = {
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  links: Link[];
  navigation: NavigationSettings;
  design: DesignSettings;
  posts: PostsSettings;
  products: ProductsSettings;
  recommendations: RecommendationsSettings;
  signup: SignupSettings;
};

const baseProfile: ProfileData = {
  handle: "",
  displayName: "Creator Profile",
  bio: "",
  avatarUrl: "",
  links: [],
  navigation: {
    showProducts: true,
    showPosts: true,
    showLinks: true,
    showRecommendations: true,
  },
  design: {
    accentColor: "#8C5B97",
    backgroundColor: "#f3f4f8",
    textColor: "#50505A",
    buttonTextColor: "#FFFFFF",
    headingFont: "Inter",
    headingWeight: "Normal",
    headingLineHeight: 1,
    bodyFont: "Open Sans",
    bodyWeight: "Normal",
    bodyLineHeight: 1,
    customCss: "",
  },
  posts: {
    enabled: true,
    featuredPost: "newest",
    visibility: "anyone",
  },
  products: {
    enabled: true,
    products: [],
  },
  recommendations: {
    enabled: true,
    creators: [],
  },
  signup: {
    sendConfirmationEmail: true,
    redirectType: "url",
    redirectUrl: "https://app.kit.com/confirm-subscription",
    autoConfirm: false,
  },
};

const PROFILE_FONT_MAP: Record<string, string> = {
  Inter: FONT_FAMILIES.inter,
  Roboto: FONT_FAMILIES.roboto,
  "Open Sans": FONT_FAMILIES.openSans,
  "Playfair Display": FONT_FAMILIES.playfair,
  Lato: FONT_FAMILIES.lato,
  Merriweather: FONT_FAMILIES.merriweather,
};

const resolveProfileFont = (value: string) => PROFILE_FONT_MAP[value] || value;

const toHandle = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const buildDefaultProfile = (
  name: string | null,
  email: string | null,
): ProfileData => {
  const displayName = name?.trim() || "Creator Profile";
  const emailHandle = email?.split("@")[0] || "";
  const handleCandidate = toHandle(emailHandle || displayName);
  return {
    ...baseProfile,
    displayName,
    handle: handleCandidate,
  };
};

const mergeProfile = (
  base: ProfileData,
  incoming?: Partial<ProfileData> | null,
): ProfileData => {
  if (!incoming) {
    return base;
  }

  return {
    ...base,
    ...incoming,
    links: incoming.links ?? base.links,
    navigation: { ...base.navigation, ...(incoming.navigation ?? {}) },
    design: { ...base.design, ...(incoming.design ?? {}) },
    posts: { ...base.posts, ...(incoming.posts ?? {}) },
    products: {
      ...base.products,
      ...(incoming.products ?? {}),
      products: incoming.products?.products ?? base.products.products,
    },
    recommendations: {
      ...base.recommendations,
      ...(incoming.recommendations ?? {}),
      creators:
        incoming.recommendations?.creators ?? base.recommendations.creators,
    },
    signup: { ...base.signup, ...(incoming.signup ?? {}) },
  };
};

const PLACEHOLDER_DISPLAY_NAMES = new Set(["", baseProfile.displayName]);

const PLACEHOLDER_HANDLES = new Set(["", toHandle(baseProfile.displayName)]);

const isPlaceholderValue = (
  value: string | null | undefined,
  placeholders: Set<string>,
) => {
  const normalized = value?.trim() ?? "";
  return placeholders.has(normalized);
};

const applyProfileDefaults = (
  profile: ProfileData,
  fallback: ProfileData,
): ProfileData => {
  const next = { ...profile };
  const fallbackName = fallback.displayName?.trim();
  if (
    fallbackName &&
    !isPlaceholderValue(fallbackName, PLACEHOLDER_DISPLAY_NAMES) &&
    isPlaceholderValue(next.displayName, PLACEHOLDER_DISPLAY_NAMES)
  ) {
    next.displayName = fallbackName;
  }

  const fallbackHandle = fallback.handle?.trim();
  if (
    fallbackHandle &&
    !isPlaceholderValue(fallbackHandle, PLACEHOLDER_HANDLES) &&
    isPlaceholderValue(next.handle, PLACEHOLDER_HANDLES)
  ) {
    next.handle = fallbackHandle;
  }

  return next;
};

const normalizeProfile = (
  incoming?: Record<string, unknown> | null,
): Partial<ProfileData> | null => {
  if (!incoming) {
    return null;
  }
  const next: Record<string, unknown> = { ...incoming };
  if (typeof incoming.display_name === "string" && !incoming.displayName) {
    next.displayName = incoming.display_name;
  }
  if (typeof incoming.avatar_url === "string" && !incoming.avatarUrl) {
    next.avatarUrl = incoming.avatar_url;
  }
  return next as Partial<ProfileData>;
};

const toProfilePayload = (
  profile: ProfileData,
): Omit<ProfileData, "handle"> => ({
  displayName: profile.displayName,
  bio: profile.bio,
  avatarUrl: profile.avatarUrl,
  links: profile.links,
  navigation: profile.navigation,
  design: profile.design,
  posts: profile.posts,
  products: profile.products,
  recommendations: profile.recommendations,
  signup: profile.signup,
});

type SidebarView =
  | "main"
  | "design"
  | "navigation"
  | "posts"
  | "links"
  | "products"
  | "signup"
  | "recommendations"
  | "customPages"
  | "domain"
  | "seo";

type PreviewPage = "posts" | "links" | "products" | "recommendations";

const previewPageLabels: Record<PreviewPage, string> = {
  posts: "Posts",
  links: "Links",
  products: "Products",
  recommendations: "Recommendations",
};

export default function CreatorProfileEditor() {
  const services = useMemo(() => createBrowserAppServices(), []);
  const profileRepository = services.creatorProfile;
  const [storedName] = useState<string | null>(() => getStoredUserName());
  const [storedEmail] = useState<string | null>(() => getStoredUserEmail());
  const defaultProfile = useMemo(
    () => buildDefaultProfile(storedName, storedEmail),
    [storedName, storedEmail],
  );
  const defaultProfileRef = useRef(defaultProfile);
  const [profile, setProfile] = useState<ProfileData>(defaultProfile);
  const [activeView, setActiveView] = useState<"desktop" | "mobile">("desktop");
  const [previewPage, setPreviewPage] = useState<PreviewPage>("posts");
  const [sidebarView, setSidebarView] = useState<SidebarView>("main");
  const [workspaceHandle, setWorkspaceHandle] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPublished, setIsPublished] = useState(false);
  const [customPages, setCustomPages] = useState(["About the newsletter"]);
  const [domainName, setDomainName] = useState("sundaydispatch.example.test");
  const [seoTitle, setSeoTitle] = useState("The Sunday Dispatch");
  const [seoDescription, setSeoDescription] = useState(
    "Practical systems for creators building an audience that lasts.",
  );
  const [newsletterProduct, setNewsletterProduct] = useState("No paid product");
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLoaded = useRef(false);

  const applyProfilePayload = (data: {
    profile: Record<string, unknown>;
    handle?: string | null;
  }) => {
    const normalized = normalizeProfile(data.profile);
    const merged = mergeProfile(defaultProfileRef.current, normalized);
    setProfile(applyProfileDefaults(merged, defaultProfileRef.current));
    const incomingHandle = data.handle?.trim() || "";
    const fallbackHandle = defaultProfileRef.current.handle?.trim() || null;
    setWorkspaceHandle(
      isPlaceholderValue(incomingHandle, PLACEHOLDER_HANDLES)
        ? fallbackHandle
        : incomingHandle || null,
    );
    hasLoaded.current = true;
  };

  useEffect(() => {
    let isMounted = true;
    const loadProfile = async () => {
      setIsLoading(true);
      try {
        const data = await profileRepository.get();
        if (isMounted) {
          applyProfilePayload(data);
        }
      } catch (error) {
        console.error("Failed to load creator profile", error);
        toast.error("Failed to load creator profile");
      } finally {
        if (isMounted) {
          setIsLoading(false);
          hasLoaded.current = true;
        }
      }
    };

    loadProfile();
    return () => {
      isMounted = false;
      if (saveTimeout.current) {
        clearTimeout(saveTimeout.current);
      }
    };
  }, [profileRepository]);

  useEffect(() => {
    if (!hasLoaded.current) {
      return;
    }
    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }
    saveTimeout.current = setTimeout(async () => {
      setIsSaving(true);
      try {
        await profileRepository.update(toProfilePayload(profile));
      } catch (error) {
        console.error("Failed to save creator profile", error);
        toast.error("Failed to save profile");
      } finally {
        setIsSaving(false);
      }
    }, 800);
  }, [profile, profileRepository]);

  const updateDesign = <Key extends keyof DesignSettings>(
    key: Key,
    value: DesignSettings[Key],
  ) => {
    setProfile((prev) => ({
      ...prev,
      design: {
        ...prev.design,
        [key]: value,
      },
    }));
  };

  const updateNavigation = (key: keyof NavigationSettings, value: boolean) => {
    setProfile((prev) => ({
      ...prev,
      navigation: {
        ...prev.navigation,
        [key]: value,
      },
    }));
  };

  const updatePosts = <Key extends keyof PostsSettings>(
    key: Key,
    value: PostsSettings[Key],
  ) => {
    setProfile((prev) => ({ ...prev, posts: { ...prev.posts, [key]: value } }));
  };

  const updateProducts = <Key extends keyof ProductsSettings>(
    key: Key,
    value: ProductsSettings[Key],
  ) => {
    setProfile((prev) => ({
      ...prev,
      products: { ...prev.products, [key]: value },
    }));
  };

  const updateRecommendations = <Key extends keyof RecommendationsSettings>(
    key: Key,
    value: RecommendationsSettings[Key],
  ) => {
    setProfile((prev) => ({
      ...prev,
      recommendations: { ...prev.recommendations, [key]: value },
    }));
  };

  const updateSignup = <Key extends keyof SignupSettings>(
    key: Key,
    value: SignupSettings[Key],
  ) => {
    setProfile((prev) => ({
      ...prev,
      signup: { ...prev.signup, [key]: value },
    }));
  };

  const handleManualSave = async () => {
    if (isSaving || isLoading) {
      return;
    }
    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }
    setIsSaving(true);
    try {
      await profileRepository.update(toProfilePayload(profile));
      toast.success("Profile saved");
    } catch (error) {
      console.error("Failed to save creator profile", error);
      toast.error("Failed to save profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenProfile = () => {
    if (!workspaceHandle) {
      toast.error("Profile handle not available yet");
      return;
    }
    const url = `${window.location.origin}/${workspaceHandle}`;
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    if (!opened) {
      window.location.assign(url);
    }
  };

  const handlePublish = async () => {
    if (isSaving || isLoading || isPublished) {
      return;
    }
    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }
    setIsSaving(true);
    try {
      await profileRepository.update(toProfilePayload(profile));
      setIsPublished(true);
      toast.success("Creator profile published in the demo");
    } catch (error) {
      console.error("Failed to publish creator profile", error);
      toast.error("Failed to publish profile");
    } finally {
      setIsSaving(false);
    }
  };

  const addProfileLink = () => {
    const id = `demo-link-${Date.now()}`;
    setProfile((current) => ({
      ...current,
      links: [
        ...current.links,
        {
          id,
          title: "New resource",
          url: "https://example.test/resource",
          isEnabled: true,
        },
      ],
    }));
    setSidebarView("links");
    toast.success("Demo link added");
  };

  return (
    <div className="-mx-4 -mb-16 -mt-8 flex min-h-[calc(100vh-108px)] flex-col bg-surface-muted sm:-mx-6 lg:-mx-8">
      {/* Top Bar */}
      <div className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6 lg:px-8">
        <div>
          <div className="font-[var(--font-display)] text-lg font-bold tracking-[-0.02em]">
            Creator Profile
          </div>
          <p className="mt-0.5 text-xs text-text-muted">
            Customize your public newsletter home.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 text-text-muted"
            onClick={handleOpenProfile}
          >
            <ArrowUpRight className="h-4 w-4" />
            Open
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 text-text-muted"
            asChild
          >
            <Link href="/grow/profile/reports">
              <BarChart2 className="h-4 w-4" />
              Reports
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 text-text-muted"
            disabled={isLoading || isSaving}
            onClick={handleManualSave}
          >
            <Cloud className="h-4 w-4" />
            {isSaving ? "Saving…" : "Save changes"}
          </Button>
          <Button
            size="sm"
            disabled={isLoading || isSaving || isPublished}
            onClick={handlePublish}
          >
            {isPublished ? "Published" : "Publish"}
          </Button>
        </div>
      </div>

      <div className="flex min-h-[720px] flex-1 flex-col gap-5 overflow-hidden p-4 sm:p-6 xl:flex-row">
        {/* Left Side - Preview Area */}
        <div className="relative flex min-w-0 flex-1 flex-col items-center">
          {/* Preview Controls */}
          <div className="mb-4 flex w-full max-w-[1000px] items-center justify-between gap-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-2 bg-surface"
                  aria-label="Choose profile page to preview"
                >
                  {previewPageLabels[previewPage]}
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-52 rounded-[10px] p-1.5"
              >
                {(Object.keys(previewPageLabels) as PreviewPage[]).map(
                  (page) => (
                    <DropdownMenuItem
                      key={page}
                      className="rounded-md px-3 py-2"
                      onSelect={() => setPreviewPage(page)}
                    >
                      {previewPageLabels[page]}
                    </DropdownMenuItem>
                  ),
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <div
              className="flex rounded-lg border border-border bg-surface p-0.5"
              aria-label="Preview size"
              role="group"
            >
              <button
                type="button"
                onClick={() => setActiveView("desktop")}
                aria-label="Desktop preview"
                aria-pressed={activeView === "desktop"}
                className={cn(
                  "rounded-md p-1.5 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
                  activeView === "desktop"
                    ? "bg-surface-muted text-text"
                    : "text-text-muted",
                )}
              >
                <Monitor className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveView("mobile")}
                aria-label="Mobile preview"
                aria-pressed={activeView === "mobile"}
                className={cn(
                  "rounded-md p-1.5 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
                  activeView === "mobile"
                    ? "bg-surface-muted text-text"
                    : "text-text-muted",
                )}
              >
                <Smartphone className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Preview Canvas */}
          <div className="flex w-full flex-1 justify-center overflow-y-auto">
            <div
              className={cn(
                "flex min-h-[760px] flex-col overflow-hidden rounded-[10px] border border-border shadow-card transition-all duration-300",
                activeView === "desktop"
                  ? "w-full max-w-[1000px]"
                  : "w-[375px]",
              )}
              style={{
                fontFamily: resolveProfileFont(profile.design.bodyFont),
                color: profile.design.textColor,
                backgroundColor: profile.design.backgroundColor,
              }}
            >
              {profile.design.customCss ? (
                <style
                  dangerouslySetInnerHTML={{ __html: profile.design.customCss }}
                />
              ) : null}
              {/* Profile Content */}
              <div className="flex-1 flex flex-col items-center pt-20 px-8 pb-12 text-center max-w-2xl mx-auto w-full">
                {/* Avatar */}
                <div className="h-24 w-24 rounded-full bg-surface-muted mb-6 overflow-hidden ring-4 ring-surface shadow-sm">
                  {profile.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center bg-surface-muted text-text-muted text-xl font-semibold">
                      {getInitials(profile.displayName) || "CP"}
                    </div>
                  )}
                </div>

                {/* Name & Bio */}
                <h1
                  className="text-4xl font-normal mb-2 tracking-tight"
                  style={{
                    fontFamily: resolveProfileFont(profile.design.headingFont),
                    fontWeight:
                      profile.design.headingWeight === "Bold" ? 700 : 400,
                    lineHeight: profile.design.headingLineHeight,
                  }}
                >
                  {profile.displayName}
                </h1>
                <div className="text-lg text-text-muted mb-8">
                  by {profile.handle || workspaceHandle || "Creator"}
                </div>

                <p
                  className="text-text-muted leading-relaxed mb-12 max-w-xl"
                  style={{
                    fontWeight:
                      profile.design.bodyWeight === "Bold" ? 700 : 400,
                    lineHeight: profile.design.bodyLineHeight,
                  }}
                >
                  {profile.bio}
                </p>

                {/* Subscribe Form */}
                <div className="w-full max-w-md flex gap-2 mb-20">
                  <input
                    type="email"
                    placeholder="Email address"
                    aria-label="Preview email address"
                    className="h-12 flex-1 rounded-md border border-border bg-surface px-4 shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                  <button
                    type="button"
                    onClick={() => toast.success("Subscription simulated")}
                    className="h-12 rounded-md px-8 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: profile.design.accentColor,
                      color: profile.design.buttonTextColor,
                    }}
                  >
                    Subscribe
                  </button>
                </div>

                {/* Footer Navigation */}
                <div className="flex flex-wrap items-center justify-center gap-6 text-sm font-medium text-text-muted">
                  {profile.navigation.showPosts && (
                    <button
                      type="button"
                      onClick={() => setPreviewPage("posts")}
                      className={cn(
                        "border-b-2 pb-0.5 transition-colors hover:text-text",
                        previewPage === "posts"
                          ? "border-text text-text"
                          : "border-transparent",
                      )}
                    >
                      Posts
                    </button>
                  )}
                  {profile.navigation.showLinks && (
                    <button
                      type="button"
                      onClick={() => setPreviewPage("links")}
                      className={cn(
                        "border-b-2 pb-0.5 transition-colors hover:text-text",
                        previewPage === "links"
                          ? "border-text text-text"
                          : "border-transparent",
                      )}
                    >
                      Links
                    </button>
                  )}
                  {profile.navigation.showProducts && (
                    <button
                      type="button"
                      onClick={() => setPreviewPage("products")}
                      className={cn(
                        "border-b-2 pb-0.5 transition-colors hover:text-text",
                        previewPage === "products"
                          ? "border-text text-text"
                          : "border-transparent",
                      )}
                    >
                      Products
                    </button>
                  )}
                  {profile.navigation.showRecommendations && (
                    <button
                      type="button"
                      onClick={() => setPreviewPage("recommendations")}
                      className={cn(
                        "border-b-2 pb-0.5 transition-colors hover:text-text",
                        previewPage === "recommendations"
                          ? "border-text text-text"
                          : "border-transparent",
                      )}
                    >
                      Recommendations
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar - Settings */}
        <aside
          className="relative z-10 flex h-full min-h-[620px] w-full shrink-0 flex-col overflow-hidden rounded-[10px] border border-border bg-surface xl:w-[360px]"
          aria-label="Creator profile settings"
        >
          {sidebarView === "main" ? (
            <div className="space-y-7 overflow-y-auto p-5">
              {/* Customize Section */}
              <div className="space-y-2">
                <h3 className="mb-3 text-xs font-semibold text-text-muted">
                  Customize
                </h3>
                <SidebarItem
                  icon={<Palette className="h-4 w-4" />}
                  label="Design & Template"
                  onClick={() => setSidebarView("design")}
                />
                <SidebarItem
                  icon={<Menu className="h-4 w-4" />}
                  label="Navigation Menu"
                  onClick={() => setSidebarView("navigation")}
                />
                <SidebarItem
                  icon={<Mail className="h-4 w-4" />}
                  label="Sign Up Form"
                  onClick={() => setSidebarView("signup")}
                />
              </div>

              {/* Pages Section */}
              <div className="space-y-2">
                <h3 className="mb-3 text-xs font-semibold text-text-muted">
                  Pages
                </h3>
                <SidebarItem
                  icon={<FileText className="h-4 w-4" />}
                  label="Newsletter Posts"
                  onClick={() => setSidebarView("posts")}
                />
                <SidebarItem
                  icon={<ShoppingBag className="h-4 w-4" />}
                  label="Products"
                  onClick={() => setSidebarView("products")}
                />
                <SidebarItem
                  icon={<User className="h-4 w-4" />}
                  label="Recommendations"
                  onClick={() => setSidebarView("recommendations")}
                />
                <SidebarItem
                  icon={<LinkIcon className="h-4 w-4" />}
                  label="Links"
                  onClick={() => setSidebarView("links")}
                />
                <SidebarItem
                  icon={<Layout className="h-4 w-4" />}
                  label="Custom Pages"
                  onClick={() => setSidebarView("customPages")}
                />
              </div>

              {/* Configure Section */}
              <div className="space-y-2">
                <h3 className="mb-3 text-xs font-semibold text-text-muted">
                  Configure
                </h3>
                <SidebarItem
                  icon={<Globe className="h-4 w-4" />}
                  label="Domain Name"
                  onClick={() => setSidebarView("domain")}
                />
                <SidebarItem
                  icon={<Settings className="h-4 w-4" />}
                  label="SEO"
                  onClick={() => setSidebarView("seo")}
                />
              </div>
            </div>
          ) : sidebarView === "design" ? (
            <div className="flex flex-col h-full">
              {/* Header */}
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <button
                  type="button"
                  aria-label="Back to profile settings"
                  onClick={() => setSidebarView("main")}
                  className="p-1 hover:bg-surface-muted rounded-md transition-colors"
                >
                  <ArrowLeft className="h-4 w-4 text-text-muted" />
                </button>
                <span className="font-medium text-sm">Design & Template</span>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                {/* Colors */}
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <ColorInput
                      label="Accent Color"
                      value={profile.design.accentColor}
                      onChange={(v) => updateDesign("accentColor", v)}
                    />
                    <ColorInput
                      label="Text Color"
                      value={profile.design.textColor}
                      onChange={(v) => updateDesign("textColor", v)}
                    />
                    <ColorInput
                      label="Background Color"
                      value={profile.design.backgroundColor}
                      onChange={(v) => updateDesign("backgroundColor", v)}
                    />
                  </div>
                  <ColorInput
                    label="Button Text Color"
                    value={profile.design.buttonTextColor}
                    onChange={(v) => updateDesign("buttonTextColor", v)}
                  />
                </div>

                {/* Fonts */}
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-medium text-sm">Fonts</h3>
                    <ChevronUp className="h-4 w-4 text-text-muted" />
                  </div>

                  {/* Heading Font */}
                  <div className="space-y-3">
                    <label className="text-xs font-medium text-text-muted">
                      Heading Font
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        value={profile.design.headingFont}
                        onChange={(v) => updateDesign("headingFont", v)}
                        options={[
                          "Inter",
                          "Roboto",
                          "Open Sans",
                          "Playfair Display",
                        ]}
                      />
                      <Select
                        value={profile.design.headingWeight}
                        onChange={(v) => updateDesign("headingWeight", v)}
                        options={["Normal", "Bold"]}
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-text-muted">
                        <span>Heading Line Height</span>
                        <span>{profile.design.headingLineHeight}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min="0.8"
                          max="2"
                          step="0.1"
                          value={profile.design.headingLineHeight}
                          onChange={(e) =>
                            updateDesign(
                              "headingLineHeight",
                              parseFloat(e.target.value),
                            )
                          }
                          className="flex-1 h-1 bg-surface-muted rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-brand-dark [&::-webkit-slider-thumb]:rounded-full"
                        />
                        <input
                          type="number"
                          value={profile.design.headingLineHeight}
                          onChange={(e) =>
                            updateDesign(
                              "headingLineHeight",
                              parseFloat(e.target.value),
                            )
                          }
                          className="w-12 h-8 text-xs border border-border rounded px-2 text-center"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Body Font */}
                  <div className="space-y-3">
                    <label className="text-xs font-medium text-text-muted">
                      Body Font
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        value={profile.design.bodyFont}
                        onChange={(v) => updateDesign("bodyFont", v)}
                        options={["Inter", "Roboto", "Open Sans", "Lato"]}
                      />
                      <Select
                        value={profile.design.bodyWeight}
                        onChange={(v) => updateDesign("bodyWeight", v)}
                        options={["Normal", "Bold"]}
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs text-text-muted">
                        <span>Body Line Height</span>
                        <span>{profile.design.bodyLineHeight}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min="0.8"
                          max="2"
                          step="0.1"
                          value={profile.design.bodyLineHeight}
                          onChange={(e) =>
                            updateDesign(
                              "bodyLineHeight",
                              parseFloat(e.target.value),
                            )
                          }
                          className="flex-1 h-1 bg-surface-muted rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-brand-dark [&::-webkit-slider-thumb]:rounded-full"
                        />
                        <input
                          type="number"
                          value={profile.design.bodyLineHeight}
                          onChange={(e) =>
                            updateDesign(
                              "bodyLineHeight",
                              parseFloat(e.target.value),
                            )
                          }
                          className="w-12 h-8 text-xs border border-border rounded px-2 text-center"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Advanced */}
                <div className="space-y-4 pt-4 border-t border-border">
                  <div className="flex items-center justify-between">
                    <h3 className="font-medium text-sm">Advanced</h3>
                    <ChevronUp className="h-4 w-4 text-text-muted" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium text-text-muted">
                      Custom CSS
                    </label>
                    <textarea
                      value={profile.design.customCss}
                      onChange={(e) =>
                        updateDesign("customCss", e.target.value)
                      }
                      className="w-full h-24 p-3 text-xs font-mono border border-border rounded-md resize-none focus:outline-none focus:border-text-muted"
                      placeholder="/* Enter custom CSS here */"
                    />
                  </div>

                  <a
                    href="https://help.kit.com/en/articles/9053606-onboarding-the-newsletter-plan"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-text-muted underline hover:text-text"
                  >
                    Learn how to use custom CSS with Creator Profile
                  </a>
                </div>
              </div>
            </div>
          ) : sidebarView === "navigation" ? (
            <div className="flex flex-col h-full">
              {/* Header */}
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <button
                  type="button"
                  aria-label="Back to profile settings"
                  onClick={() => setSidebarView("main")}
                  className="p-1 hover:bg-surface-muted rounded-md transition-colors"
                >
                  <ArrowLeft className="h-4 w-4 text-text-muted" />
                </button>
                <span className="font-medium text-sm">Navigation Menu</span>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <ToggleItem
                  label="Products"
                  checked={profile.navigation.showProducts}
                  onChange={(v) => updateNavigation("showProducts", v)}
                />
                <ToggleItem
                  label="Posts"
                  checked={profile.navigation.showPosts}
                  onChange={(v) => updateNavigation("showPosts", v)}
                />
                <ToggleItem
                  label="Links"
                  checked={profile.navigation.showLinks}
                  onChange={(v) => updateNavigation("showLinks", v)}
                />
                <ToggleItem
                  label="Recommendations"
                  checked={profile.navigation.showRecommendations}
                  onChange={(v) => updateNavigation("showRecommendations", v)}
                />

                <Button
                  variant="outline"
                  className="w-full gap-2 mt-4 bg-surface-muted/50 border-dashed hover:bg-surface-muted"
                  onClick={addProfileLink}
                >
                  <Plus className="h-4 w-4" />
                  Add External Link
                </Button>
              </div>
            </div>
          ) : sidebarView === "posts" ? (
            <div className="flex flex-col h-full">
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <button
                  type="button"
                  aria-label="Back to profile settings"
                  onClick={() => setSidebarView("main")}
                  className="p-1 hover:bg-surface-muted rounded-md transition-colors"
                >
                  <ArrowLeft className="h-4 w-4 text-text-muted" />
                </button>
                <span className="font-medium text-sm">Newsletter Posts</span>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      Show Newsletter Posts
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={profile.posts.enabled}
                        onChange={(e) =>
                          updatePosts("enabled", e.target.checked)
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-surface-muted peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-brand/25 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-surface after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-surface after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-success"></div>
                    </label>
                  </div>
                  <p className="text-xs text-text-muted">
                    This will add an item to the navigation and display a list
                    of your public Broadcasts
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-medium text-text-muted">
                    Featured post
                  </label>
                  <div className="flex bg-surface-muted p-1 rounded-md">
                    <button
                      onClick={() => updatePosts("featuredPost", "newest")}
                      className={cn(
                        "flex-1 py-1.5 text-xs font-medium rounded-sm transition-colors",
                        profile.posts.featuredPost === "newest"
                          ? "bg-surface shadow-sm text-text"
                          : "text-text-muted hover:text-text",
                      )}
                    >
                      Newest post
                    </button>
                    <button
                      onClick={() => updatePosts("featuredPost", "selected")}
                      className={cn(
                        "flex-1 py-1.5 text-xs font-medium rounded-sm transition-colors",
                        profile.posts.featuredPost === "selected"
                          ? "bg-surface shadow-sm text-text"
                          : "text-text-muted hover:text-text",
                      )}
                    >
                      Selected post
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-medium text-text-muted">
                    Post Visibility
                  </label>
                  <div className="flex bg-surface-muted p-1 rounded-md">
                    <button
                      onClick={() => updatePosts("visibility", "anyone")}
                      className={cn(
                        "flex-1 py-1.5 text-xs font-medium rounded-sm transition-colors",
                        profile.posts.visibility === "anyone"
                          ? "bg-surface shadow-sm text-text"
                          : "text-text-muted hover:text-text",
                      )}
                    >
                      Anyone
                    </button>
                    <button
                      onClick={() => updatePosts("visibility", "subscribers")}
                      className={cn(
                        "flex-1 py-1.5 text-xs font-medium rounded-sm transition-colors",
                        profile.posts.visibility === "subscribers"
                          ? "bg-surface shadow-sm text-text"
                          : "text-text-muted hover:text-text",
                      )}
                    >
                      Subscribers Only
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-medium text-text-muted">
                    Public posts
                  </label>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-text-muted font-normal"
                    onClick={() =>
                      toast.info(
                        "Broadcast selection is simulated in this demo",
                      )
                    }
                  >
                    Select broadcasts to display publicly
                  </Button>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-medium text-text-muted">
                    Newsletter product
                  </label>
                  <Select
                    value={newsletterProduct}
                    onChange={setNewsletterProduct}
                    options={[
                      "No paid product",
                      ...profile.products.products.map(
                        (product) => product.name,
                      ),
                    ]}
                  />
                  <p className="text-xs text-text-muted">
                    Customers of this product can access your paid posts.
                  </p>
                </div>

                <Button
                  asChild
                  className="w-full gap-2 border border-border bg-surface-muted text-text hover:bg-surface-muted/80"
                >
                  <Link href="/send/broadcasts/new">
                    <Pencil className="h-4 w-4" />
                    Write new post
                  </Link>
                </Button>
              </div>
            </div>
          ) : sidebarView === "links" ? (
            <div className="flex flex-col h-full">
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <button
                  type="button"
                  aria-label="Back to profile settings"
                  onClick={() => setSidebarView("main")}
                  className="p-1 hover:bg-surface-muted rounded-md transition-colors"
                >
                  <ArrowLeft className="h-4 w-4 text-text-muted" />
                </button>
                <span className="font-medium text-sm">Links</span>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Show Links</span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={profile.navigation.showLinks}
                        onChange={(e) =>
                          updateNavigation("showLinks", e.target.checked)
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-surface-muted peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-brand/25 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-surface after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-surface after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-success"></div>
                    </label>
                  </div>
                  <p className="text-xs text-text-muted">
                    This will add an item to the navigation and display a list
                    of links
                  </p>
                </div>

                <div className="space-y-3">
                  {profile.links.map((link) => (
                    <div
                      key={link.id}
                      className="flex items-start gap-3 p-3 border border-border rounded-md bg-surface group"
                    >
                      <GripVertical className="h-4 w-4 text-text-muted cursor-move mt-1" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">
                          {link.title}
                        </div>
                        <div className="text-xs text-text-muted truncate">
                          {link.url}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          className="p-1 hover:bg-surface-muted rounded"
                          aria-label={`Edit ${link.title}`}
                          onClick={() => {
                            setProfile((current) => ({
                              ...current,
                              links: current.links.map((item) =>
                                item.id === link.id
                                  ? { ...item, title: `${item.title} (edited)` }
                                  : item,
                              ),
                            }));
                            toast.success("Demo link updated");
                          }}
                        >
                          <Pencil className="h-3 w-3 text-text-muted" />
                        </button>
                        <button
                          type="button"
                          className="p-1 hover:bg-surface-muted rounded"
                          aria-label={`Delete ${link.title}`}
                          onClick={() =>
                            setProfile((current) => ({
                              ...current,
                              links: current.links.filter(
                                (item) => item.id !== link.id,
                              ),
                            }))
                          }
                        >
                          <Trash2 className="h-3 w-3 text-text-muted" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    className="w-full gap-2 bg-surface-muted/50 border-dashed hover:bg-surface-muted"
                    onClick={addProfileLink}
                  >
                    <Plus className="h-4 w-4" />
                    Add new link
                  </Button>
                </div>
              </div>
            </div>
          ) : sidebarView === "products" ? (
            <div className="flex flex-col h-full">
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <button
                  type="button"
                  aria-label="Back to profile settings"
                  onClick={() => setSidebarView("main")}
                  className="p-1 hover:bg-surface-muted rounded-md transition-colors"
                >
                  <ArrowLeft className="h-4 w-4 text-text-muted" />
                </button>
                <span className="font-medium text-sm">Products</span>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      Show Commerce Products
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={profile.products.enabled}
                        onChange={(e) =>
                          updateProducts("enabled", e.target.checked)
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-surface-muted peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-brand/25 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-surface after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-surface after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-success"></div>
                    </label>
                  </div>
                  <p className="text-xs text-text-muted">
                    This will add an item to the navigation and display a list
                    of your selected products
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="text-xs font-medium text-text-muted uppercase tracking-wider mb-2">
                    Select which products to show on your products page
                  </div>
                  <div className="flex justify-between text-xs font-medium text-text-muted px-2 mb-2">
                    <span>NAME</span>
                    <span>PRICE</span>
                  </div>
                  <div className="space-y-1">
                    {profile.products.products.map((product) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between p-3 border border-border rounded-md bg-surface"
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={product.isEnabled}
                            onChange={() => {
                              const newProducts = profile.products.products.map(
                                (p) =>
                                  p.id === product.id
                                    ? { ...p, isEnabled: !p.isEnabled }
                                    : p,
                              );
                              updateProducts("products", newProducts);
                            }}
                            className="rounded border-border text-success focus:ring-success"
                          />
                          <span className="text-sm font-medium">
                            {product.name}
                          </span>
                        </div>
                        <span className="text-sm text-text-muted">
                          ${product.price.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : sidebarView === "signup" ? (
            <div className="flex flex-col h-full">
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <button
                  type="button"
                  aria-label="Back to profile settings"
                  onClick={() => setSidebarView("main")}
                  className="p-1 hover:bg-surface-muted rounded-md transition-colors"
                >
                  <ArrowLeft className="h-4 w-4 text-text-muted" />
                </button>
                <span className="font-medium text-sm">Sign Up Form</span>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                <div className="space-y-4">
                  <h3 className="font-medium text-sm">
                    Confirmation email settings
                  </h3>
                  <p className="text-xs text-text-muted">
                    Also known as the incentive email, this is the first email
                    new subscribers to your list will receive. This will be sent
                    once to new subscribers from this form.
                  </p>

                  <div className="flex items-center justify-between">
                    <span className="text-sm">Send confirmation email</span>
                    <input
                      type="checkbox"
                      checked={profile.signup.sendConfirmationEmail}
                      onChange={(e) =>
                        updateSignup("sendConfirmationEmail", e.target.checked)
                      }
                      className="rounded border-border text-success focus:ring-success h-4 w-4"
                    />
                  </div>

                  <Button
                    variant="outline"
                    className="bg-surface"
                    onClick={() =>
                      toast.info("Confirmation email editing is simulated")
                    }
                  >
                    Edit email contents
                  </Button>
                  <a
                    href="https://help.kit.com/en/articles/9053606-onboarding-the-newsletter-plan"
                    target="_blank"
                    rel="noreferrer"
                    className="block text-xs text-primary hover:underline"
                  >
                    Learn about the confirmation email
                  </a>
                </div>

                <div className="space-y-4">
                  <h3 className="font-medium text-sm">
                    After confirming, redirect subscribers to:
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      onClick={() => updateSignup("redirectType", "url")}
                      className={cn(
                        "p-4 border rounded-lg text-left transition-all",
                        profile.signup.redirectType === "url"
                          ? "border-primary bg-brand-soft ring-1 ring-primary"
                          : "border-border hover:border-text-muted",
                      )}
                    >
                      <LinkIcon className="h-5 w-5 mb-2 text-text-muted" />
                      <div className="font-medium text-sm">URL</div>
                      <div className="text-xs text-text-muted">
                        Send to a webpage
                      </div>
                    </button>
                    <button
                      onClick={() => updateSignup("redirectType", "download")}
                      className={cn(
                        "p-4 border rounded-lg text-left transition-all",
                        profile.signup.redirectType === "download"
                          ? "border-primary bg-brand-soft ring-1 ring-primary"
                          : "border-border hover:border-text-muted",
                      )}
                    >
                      <Download className="h-5 w-5 mb-2 text-text-muted" />
                      <div className="font-medium text-sm">Download</div>
                      <div className="text-xs text-text-muted">
                        Start a download
                      </div>
                    </button>
                  </div>

                  {profile.signup.redirectType === "url" && (
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-text-muted">
                        URL
                      </label>
                      <input
                        type="text"
                        value={profile.signup.redirectUrl}
                        onChange={(e) =>
                          updateSignup("redirectUrl", e.target.value)
                        }
                        className="w-full h-9 px-3 text-sm border border-border rounded-md focus:outline-none focus:border-text-muted"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-start gap-3 pt-4 border-t border-border">
                  <input
                    type="checkbox"
                    checked={profile.signup.autoConfirm}
                    onChange={(e) =>
                      updateSignup("autoConfirm", e.target.checked)
                    }
                    className="mt-1 rounded border-border text-success focus:ring-success h-4 w-4"
                  />
                  <div>
                    <div className="text-sm font-medium">
                      Auto-confirm new subscribers (not recommended)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : sidebarView === "customPages" ? (
            <SettingsPanel
              title="Custom Pages"
              onBack={() => setSidebarView("main")}
            >
              <p className="text-sm leading-6 text-text-muted">
                Add simple pages to your public profile navigation. Changes stay
                in this browser.
              </p>
              <div className="space-y-2">
                {customPages.map((page, index) => (
                  <div
                    key={`${page}-${index}`}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-3"
                  >
                    <span className="text-sm font-medium">{page}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${page}`}
                      onClick={() =>
                        setCustomPages((current) =>
                          current.filter((_, pageIndex) => pageIndex !== index),
                        )
                      }
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setCustomPages((current) => [
                    ...current,
                    `Custom page ${current.length + 1}`,
                  ]);
                  toast.success("Custom page added locally");
                }}
              >
                <Plus className="size-4" /> Add custom page
              </Button>
            </SettingsPanel>
          ) : sidebarView === "domain" ? (
            <SettingsPanel
              title="Domain Name"
              onBack={() => setSidebarView("main")}
            >
              <p className="text-sm leading-6 text-text-muted">
                Preview a custom domain without making DNS or network changes.
              </p>
              <div className="space-y-2">
                <Label htmlFor="profile-domain">Profile domain</Label>
                <Input
                  id="profile-domain"
                  value={domainName}
                  onChange={(event) => setDomainName(event.target.value)}
                />
              </div>
              <Button
                type="button"
                onClick={() =>
                  toast.success("Domain preference saved locally", {
                    description: "No DNS request was made.",
                  })
                }
              >
                Save domain
              </Button>
            </SettingsPanel>
          ) : sidebarView === "seo" ? (
            <SettingsPanel title="SEO" onBack={() => setSidebarView("main")}>
              <p className="text-sm leading-6 text-text-muted">
                Control the title and description used in this demo profile
                preview.
              </p>
              <div className="space-y-2">
                <Label htmlFor="profile-seo-title">Page title</Label>
                <Input
                  id="profile-seo-title"
                  value={seoTitle}
                  onChange={(event) => setSeoTitle(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-seo-description">
                  Meta description
                </Label>
                <Textarea
                  id="profile-seo-description"
                  value={seoDescription}
                  onChange={(event) => setSeoDescription(event.target.value)}
                  className="min-h-28"
                />
              </div>
              <Button
                type="button"
                onClick={() => toast.success("SEO settings saved locally")}
              >
                Save SEO settings
              </Button>
            </SettingsPanel>
          ) : sidebarView === "recommendations" ? (
            <div className="flex flex-col h-full">
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <button
                  type="button"
                  aria-label="Back to profile settings"
                  onClick={() => setSidebarView("main")}
                  className="p-1 hover:bg-surface-muted rounded-md transition-colors"
                >
                  <ArrowLeft className="h-4 w-4 text-text-muted" />
                </button>
                <span className="font-medium text-sm">Recommendations</span>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      Show Recommendations
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={profile.recommendations.enabled}
                        onChange={(e) =>
                          updateRecommendations("enabled", e.target.checked)
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-surface-muted peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-brand/25 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-surface after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-surface after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-success"></div>
                    </label>
                  </div>
                  <p className="text-xs text-text-muted">
                    This will add an item to the navigation and display a list
                    of your recommendations
                  </p>
                </div>

                <div className="bg-surface-muted/30 p-4 rounded-lg border border-border space-y-3">
                  <p className="text-xs text-text-muted">
                    Visit the Creator Network page to make changes to your
                    recommendations.
                  </p>
                  <Button
                    asChild
                    className="w-full gap-2 border border-border bg-surface-muted text-text hover:bg-surface-muted/80"
                  >
                    <Link href="/grow/recommendations">
                      Go to Creator Network <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-sm">
                        Creators I recommend
                      </h3>
                      <p className="text-xs text-text-muted mt-1">
                        These are fellow creators that I follow and you should
                        too. Check them out!
                      </p>
                    </div>
                    <button
                      type="button"
                      className="text-xs text-text-muted hover:text-text"
                      onClick={() =>
                        updateRecommendations(
                          "creators",
                          profile.recommendations.creators.map((creator) => ({
                            ...creator,
                            isEnabled: false,
                          })),
                        )
                      }
                    >
                      Deselect all
                    </button>
                  </div>

                  <div className="space-y-3">
                    {profile.recommendations.creators.map((creator) => (
                      <div
                        key={creator.id}
                        className="flex items-start gap-3 p-3 border border-border rounded-md bg-surface"
                      >
                        <div className="h-10 w-10 rounded-full bg-surface-muted shrink-0 overflow-hidden">
                          {/* Avatar placeholder */}
                          <User className="h-full w-full p-2 text-text-muted" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-sm font-medium truncate">
                              {creator.name}
                            </span>
                            <span className="text-xs">👋</span>
                          </div>
                          <div className="text-xs text-text-muted line-clamp-2">
                            {creator.bio}
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={creator.isEnabled}
                          onChange={() => {
                            const newCreators =
                              profile.recommendations.creators.map((c) =>
                                c.id === creator.id
                                  ? { ...c, isEnabled: !c.isEnabled }
                                  : c,
                              );
                            updateRecommendations("creators", newCreators);
                          }}
                          className="mt-1 rounded border-border text-primary focus:ring-primary h-5 w-5"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function SidebarItem({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative z-10 flex min-h-10 w-full items-center gap-3 rounded-md px-2 py-2 text-sm text-text transition-colors hover:bg-surface-muted"
    >
      <span className="text-text-muted group-hover:text-text transition-colors">
        {icon}
      </span>
      <span>{label}</span>
    </button>
  );
}

function SettingsPanel({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border p-4">
        <button
          type="button"
          aria-label="Back to profile settings"
          onClick={onBack}
          className="rounded-md p-1 transition-colors hover:bg-surface-muted"
        >
          <ArrowLeft className="size-4 text-text-muted" />
        </button>
        <span className="text-sm font-medium">{title}</span>
      </div>
      <div className="flex-1 space-y-6 overflow-y-auto p-6">{children}</div>
    </div>
  );
}

function ToggleItem({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between p-3 border border-border rounded-md bg-surface">
      <div className="flex items-center gap-3">
        <GripVertical className="h-4 w-4 text-text-muted cursor-move" />
        <span className="text-sm font-medium">{label}</span>
      </div>
      <label className="relative inline-flex items-center cursor-pointer">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only peer"
        />
        <div className="w-11 h-6 bg-surface-muted peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-brand/25 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-surface after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-surface after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-success"></div>
      </label>
    </div>
  );
}

function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-text-muted">{label}</label>
      <div className="flex items-center gap-2 border border-border rounded-md p-1 pl-2 relative">
        <div
          className="w-4 h-4 rounded-sm border border-border/50 shadow-sm shrink-0"
          style={{ backgroundColor: value.replace(/\s/g, "") }}
        />
        <input
          type="color"
          value={
            value.replace(/\s/g, "").length === 7
              ? value.replace(/\s/g, "")
              : "#000000"
          }
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="absolute left-2 top-1.5 w-4 h-4 opacity-0 cursor-pointer"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 text-xs uppercase focus:outline-none text-text-muted font-mono bg-transparent"
          spellCheck={false}
        />
      </div>
    </div>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (val: string) => void;
  options: string[];
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 pl-3 pr-8 text-sm border border-border rounded-md appearance-none bg-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-brand/20"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-text-muted pointer-events-none" />
    </div>
  );
}
