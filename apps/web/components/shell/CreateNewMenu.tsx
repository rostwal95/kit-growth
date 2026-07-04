const items = [
  { label: "Landing page", href: "/grow/landing-pages" },
  { label: "Form", href: "/grow/forms" },
  { label: "Broadcast", href: "/send/broadcasts" },
  { label: "Sequence", href: "/automations/sequences", disabled: true },
];

export default function CreateNewMenu() {
  return (
    <details className="relative">
      <summary className="list-none rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground cursor-pointer">
        Create new
      </summary>
      <div className="absolute right-0 top-full z-50 mt-2 w-48 rounded-2xl border border-border bg-surface p-2 shadow-xl">
        {items.map((item) => {
          if (item.disabled) {
            return (
              <div
                key={item.label}
                className="rounded-lg px-3 py-2 text-sm text-text-muted opacity-60"
              >
                {item.label}
              </div>
            );
          }

          return (
            <a
              key={item.label}
              href={item.href}
              className="block rounded-lg px-3 py-2 text-sm text-text-muted hover:bg-surface-muted hover:text-text"
            >
              {item.label}
            </a>
          );
        })}
      </div>
    </details>
  );
}
