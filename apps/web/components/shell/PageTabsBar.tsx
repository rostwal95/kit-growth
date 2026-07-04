import type { ReactNode } from "react";
import Link from "next/link";

type PageTabsBarProps = {
  tabs: { id: string; label: string; href?: string }[] | string[];
  active?: string;
  trailing?: ReactNode;
  sticky?: boolean;
  basePath?: string;
  ariaLabel?: string;
  onTabChange?: (id: string) => void;
};

export default function PageTabsBar({
  tabs,
  active,
  trailing,
  sticky = false,
  basePath,
  ariaLabel = "Page sections",
  onTabChange,
}: PageTabsBarProps) {
  const normalizedTabs = tabs.map((tab) =>
    typeof tab === "string" ? { id: tab, label: tab } : tab,
  );
  const activeTab = active ?? normalizedTabs[0]?.id;

  const tabList = (
    <div
      className="flex min-w-max items-end gap-7"
      role={
        basePath || normalizedTabs.some((tab) => tab.href)
          ? undefined
          : "tablist"
      }
    >
      {normalizedTabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const className = [
          "relative min-h-11 pb-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
          isActive
            ? "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand"
            : "text-text-muted hover:text-text",
        ].join(" ");

        const href =
          tab.href ?? (basePath ? `${basePath}?tab=${tab.id}` : null);

        if (href) {
          return (
            <Link
              key={tab.id}
              href={href}
              className={className}
              aria-current={isActive ? "page" : undefined}
            >
              {tab.label}
            </Link>
          );
        }

        return (
          <button
            key={tab.id}
            type="button"
            className={className}
            role="tab"
            aria-selected={isActive}
            onClick={() => onTabChange?.(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className={[
        "flex items-end justify-between gap-4 overflow-x-auto border-b border-border",
        sticky ? "sticky top-[64px] z-30 bg-bg/95 backdrop-blur" : "",
      ].join(" ")}
    >
      {basePath || normalizedTabs.some((tab) => tab.href) ? (
        <nav aria-label={ariaLabel}>{tabList}</nav>
      ) : (
        tabList
      )}
      {trailing ? (
        <div className="mb-2 flex items-center gap-2">{trailing}</div>
      ) : null}
    </div>
  );
}
