"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";

type CommandItem = {
  group: string;
  label: string;
  description: string;
  href: string;
};

const commands: CommandItem[] = [
  {
    group: "Navigate",
    label: "Dashboard",
    description: "Overview metrics and revenue",
    href: "/dashboard",
  },
  {
    group: "Navigate",
    label: "Subscribers",
    description: "List growth and engagement",
    href: "/grow/subscribers",
  },
  {
    group: "Navigate",
    label: "Landing pages",
    description: "Capture pages and forms",
    href: "/grow/landing-pages",
  },
  {
    group: "Navigate",
    label: "Templates",
    description: "Template library",
    href: "/grow/templates",
  },
  {
    group: "Navigate",
    label: "Broadcasts",
    description: "Send one-time emails",
    href: "/send/broadcasts",
  },
  {
    group: "Navigate",
    label: "Sequences",
    description: "Automations and journeys",
    href: "/automations/sequences",
  },
  {
    group: "Navigate",
    label: "Products",
    description: "Digital products and bundles",
    href: "/earn/products",
  },
  {
    group: "Navigate",
    label: "Docs",
    description: "Guides and documentation",
    href: "/learn/docs",
  },
];

export default function CommandMenu({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const prefetchedRef = useRef(false);
  const openMenu = useCallback(() => {
    setQuery("");
    setOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isMeta = event.metaKey || event.ctrlKey;
      if (isMeta && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openMenu();
      }
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openMenu]);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!open || prefetchedRef.current) {
      return;
    }
    commands.forEach((command) => {
      router.prefetch(command.href);
    });
    prefetchedRef.current = true;
  }, [open, router]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) {
      return commands;
    }
    return commands.filter(
      (item) =>
        item.label.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term),
    );
  }, [query]);

  const grouped = useMemo(() => {
    return filtered.reduce<Record<string, CommandItem[]>>((acc, item) => {
      acc[item.group] = acc[item.group] ?? [];
      acc[item.group].push(item);
      return acc;
    }, {});
  }, [filtered]);

  return (
    <>
      <button
        type="button"
        onClick={openMenu}
        className={
          compact
            ? "inline-flex size-9 items-center justify-center rounded-full text-text-muted transition hover:bg-surface-muted hover:text-text focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25"
            : "hidden items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-xs text-text-muted transition hover:text-text md:flex"
        }
        aria-label="Search"
      >
        <Search className="h-4 w-4" />
        {!compact ? (
          <>
            Search
            <span className="rounded-full border border-border px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-text-muted">
              Cmd K
            </span>
          </>
        ) : null}
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-24">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute inset-0"
            aria-label="Close command menu"
          />
          <div
            className="relative z-10 w-full max-w-xl rounded-2xl border border-border bg-surface shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-label="Search commands"
          >
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <Search className="h-4 w-4 text-text-muted" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search commands..."
                aria-label="Search commands"
                className="w-full bg-transparent text-sm text-text placeholder:text-text-muted focus:outline-none"
              />
            </div>
            <div className="max-h-[360px] overflow-y-auto p-2">
              {Object.keys(grouped).length === 0 ? (
                <div className="px-4 py-6 text-sm text-text-muted">
                  No results found.
                </div>
              ) : (
                Object.entries(grouped).map(([group, items]) => (
                  <div key={group} className="px-2 py-2">
                    <div className="px-2 pb-2 text-[10px] uppercase tracking-[0.2em] text-text-muted">
                      {group}
                    </div>
                    <div className="space-y-1">
                      {items.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setOpen(false)}
                          className="flex items-start gap-3 rounded-xl px-3 py-2 text-sm text-text-muted transition hover:bg-surface-muted hover:text-text"
                        >
                          <div className="flex-1">
                            <div className="font-medium text-text">
                              {item.label}
                            </div>
                            <div className="text-xs text-text-muted">
                              {item.description}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
