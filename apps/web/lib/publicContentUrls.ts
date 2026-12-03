import { resolvePublicApiUrl } from "@/lib/api";

export function publicLink(value: string | null | undefined) {
  if (typeof value !== "string") return undefined;
  const candidate = value.trim();
  if (!candidate || /[\\\s]/.test(candidate)) return undefined;
  if (candidate.startsWith("#") || /^\/(?!\/)/.test(candidate))
    return candidate;

  try {
    const url = new URL(candidate);
    if (url.username || url.password) return undefined;
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

export function publicImage(
  value: string | null | undefined,
  simulated: boolean,
) {
  if (!value) return undefined;
  if (
    /^data:image\/(?:avif|gif|jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(value)
  ) {
    return value;
  }
  const url = publicLink(value);
  if (!url || url.startsWith("#")) return undefined;
  if (url.startsWith("/")) {
    return !simulated && url.startsWith("/v1/media_assets/")
      ? resolvePublicApiUrl(url)
      : url;
  }
  return simulated ? undefined : url;
}
