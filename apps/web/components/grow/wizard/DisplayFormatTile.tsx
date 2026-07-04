import {
  AppWindow,
  PanelRight,
  PanelTop,
  Rows3,
  type LucideIcon,
} from "lucide-react";

type DisplayFormatTileProps = {
  title: string;
  description: string;
  selected?: boolean;
  onSelect?: () => void;
};

const formatIcons: Record<string, LucideIcon> = {
  Inline: Rows3,
  Modal: AppWindow,
  "Slide in": PanelRight,
  "Sticky bar": PanelTop,
};

export default function DisplayFormatTile({
  title,
  description,
  selected = false,
  onSelect,
}: DisplayFormatTileProps) {
  const Icon = formatIcons[title] ?? Rows3;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`group flex min-h-48 w-full flex-col rounded-[10px] border bg-surface p-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25 ${
        selected
          ? "border-brand ring-2 ring-brand/20"
          : "border-border hover:border-text-muted/60"
      }`}
    >
      <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-surface-muted text-primary">
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <h2 className="mt-6 text-base font-bold">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-text-muted">{description}</p>
      <span className="mt-auto pt-5 text-xs font-semibold text-primary">
        Choose format
      </span>
    </button>
  );
}
