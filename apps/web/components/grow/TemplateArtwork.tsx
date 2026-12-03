import Image from "next/image";
import { LayoutTemplate } from "lucide-react";

const firstParagraph = (document?: Record<string, unknown>) => {
  if (!Array.isArray(document?.content)) return "";
  const paragraph: unknown = document.content.find(
    (node: unknown) =>
      typeof node === "object" &&
      node !== null &&
      "type" in node &&
      node.type === "paragraph",
  );
  if (
    !paragraph ||
    typeof paragraph !== "object" ||
    !("content" in paragraph) ||
    !Array.isArray(paragraph.content)
  )
    return "";
  return paragraph.content
    .flatMap((node: unknown) =>
      typeof node === "object" &&
      node !== null &&
      "text" in node &&
      typeof node.text === "string"
        ? [node.text]
        : [],
    )
    .join("");
};

export default function TemplateArtwork({
  name,
  image,
  document,
  sizes = "(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw",
}: {
  name: string;
  image?: string | null;
  document?: Record<string, unknown>;
  sizes?: string;
}) {
  if (image) {
    return (
      <Image
        src={image}
        alt={`${name} preview`}
        fill
        sizes={sizes}
        className="object-cover"
        unoptimized
      />
    );
  }

  const excerpt = firstParagraph(document);
  if (!excerpt) {
    return (
      <div className="flex h-full items-center justify-center">
        <LayoutTemplate className="size-8 text-text-muted" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="flex h-full items-center justify-center bg-brand-soft px-4 py-3 sm:px-6">
      <div className="w-full max-w-sm rounded-md border border-border bg-surface p-3 shadow-card">
        <div className="h-1.5 w-8 rounded-full bg-primary" aria-hidden="true" />
        <p className="mt-2 line-clamp-3 font-serif text-sm leading-snug text-text sm:text-base">
          {excerpt}
        </p>
      </div>
    </div>
  );
}
