import Image from "next/image";

export default function WorkspacePreview() {
  return (
    <figure className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
      <Image
        src="/onboarding/video-preview.png?v=workspace-2"
        alt="The Sunday Dispatch demo dashboard showing a creator's first growth milestones"
        width={960}
        height={720}
        unoptimized
        className="aspect-[4/3] h-auto w-full object-cover"
      />
      <figcaption className="border-t border-border px-4 py-3">
        <p className="text-sm font-semibold text-text">Workspace preview</p>
        <p className="mt-1 text-xs text-text-muted">The Sunday Dispatch demo</p>
      </figcaption>
    </figure>
  );
}
