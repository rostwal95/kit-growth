"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  Blocks,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  CloudOff,
  Code2,
  CreditCard,
  FileText,
  Globe2,
  LayoutTemplate,
  Mail,
  Search,
  ShoppingBag,
  Users,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/shell/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  KitAccount,
  KitBroadcastRecord,
  KitFormRecord,
  KitPage,
  KitSubscriberRecord,
} from "@/lib/api";
import { createBrowserAppServices } from "@/lib/services/browser";

type AppDefinition = {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: LucideIcon;
};

const appCatalog: AppDefinition[] = [
  {
    id: "kit-api",
    name: "Kit API fixture",
    description:
      "Explore the account and content contracts powering this offline demo.",
    category: "Developer tools",
    icon: Code2,
  },
  {
    id: "stripe",
    name: "Stripe",
    description: "Simulate syncing purchases and customer activity to Kit.",
    category: "Commerce",
    icon: CreditCard,
  },
  {
    id: "shopify",
    name: "Shopify",
    description:
      "Simulate connecting store customers, products, and purchases.",
    category: "Commerce",
    icon: ShoppingBag,
  },
  {
    id: "zapier",
    name: "Zapier",
    description: "Preview automated workflows between Kit and other tools.",
    category: "Automation",
    icon: Workflow,
  },
  {
    id: "squarespace",
    name: "Squarespace",
    description: "Preview how forms on your site can grow your Kit audience.",
    category: "Websites",
    icon: LayoutTemplate,
  },
  {
    id: "wordpress",
    name: "WordPress",
    description: "Preview embedded signup forms and subscriber capture.",
    category: "Websites",
    icon: Globe2,
  },
];

const categories = [
  "All categories",
  ...Array.from(new Set(appCatalog.map((app) => app.category))),
];

export default function KitFixtureExplorer({
  featured,
  walkthroughHref = "#reviewer-walkthrough",
}: { featured?: ReactNode; walkthroughHref?: string | null } = {}) {
  return (
    <div className="space-y-8 pb-12">
      <PageHeader
        title="Apps & integrations"
        subtitle="Connect the tools you already use to grow and run your creator business."
        actions={
          featured ? (
            walkthroughHref && (
              <Button asChild variant="outline">
                <Link href={walkthroughHref}>Reviewer walkthrough</Link>
              </Button>
            )
          ) : (
            <Badge
              variant="outline"
              className="h-8 gap-1.5 border-success-border bg-success-soft px-3 text-success"
            >
              <CloudOff className="size-3.5" aria-hidden="true" />
              Offline demo
            </Badge>
          )
        }
      />
      {featured}
      <KitFixtureCatalog />
    </div>
  );
}

function KitFixtureCatalog() {
  const [account, setAccount] = useState<KitAccount | null>(null);
  const [forms, setForms] = useState<KitPage<KitFormRecord> | null>(null);
  const [formCount, setFormCount] = useState<number | null>(null);
  const [subscribers, setSubscribers] =
    useState<KitPage<KitSubscriberRecord> | null>(null);
  const [broadcasts, setBroadcasts] =
    useState<KitPage<KitBroadcastRecord> | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [connectedIds, setConnectedIds] = useState<Set<string>>(
    () => new Set(["kit-api"]),
  );
  const [failed, setFailed] = useState(false);

  const loadForms = async (input: { after?: string; before?: string } = {}) => {
    try {
      const provider = createBrowserAppServices().kit;
      const page = await provider.listForms({ ...input, perPage: 2 });
      setForms(page);
    } catch {
      setFailed(true);
    }
  };

  useEffect(() => {
    let active = true;
    const provider = createBrowserAppServices().kit;

    void Promise.all([
      provider.getAccount(),
      provider.listForms({ perPage: 2 }),
      provider.listForms({ perPage: 1_000 }),
      provider.listSubscribers({ perPage: 1_000 }),
      provider.listBroadcasts({ perPage: 1_000 }),
    ])
      .then(
        ([
          nextAccount,
          nextForms,
          allForms,
          nextSubscribers,
          nextBroadcasts,
        ]) => {
          if (!active) return;
          setAccount(nextAccount);
          setForms(nextForms);
          setFormCount(allForms.data.length);
          setSubscribers(nextSubscribers);
          setBroadcasts(nextBroadcasts);
        },
      )
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredApps = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return appCatalog.filter((app) => {
      if (category !== "All categories" && app.category !== category) {
        return false;
      }
      if (!normalizedQuery) return true;
      return `${app.name} ${app.description} ${app.category}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [category, query]);

  const toggleConnection = (app: AppDefinition) => {
    const wasConnected = connectedIds.has(app.id);
    setConnectedIds((current) => {
      const next = new Set(current);
      if (wasConnected) next.delete(app.id);
      else next.add(app.id);
      return next;
    });
    toast.success(
      wasConnected
        ? `${app.name} disconnected from this demo`
        : `${app.name} connected in simulation mode`,
      {
        description: "No external request was made.",
      },
    );
  };

  if (failed) {
    return (
      <Card className="rounded-[10px] border-warning-border bg-warning-soft p-8 text-center">
        <p className="font-semibold">
          The local app fixture could not be loaded.
        </p>
        <p className="mt-2 text-sm text-text-muted">
          No live fallback or external request was attempted.
        </p>
      </Card>
    );
  }

  if (!account || !forms || formCount === null || !subscribers || !broadcasts) {
    return (
      <div
        className="space-y-5"
        role="status"
        aria-label="Loading apps and integrations"
      >
        <Skeleton className="h-24 rounded-[10px]" />
        <Skeleton className="h-12 rounded-[10px]" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-52 rounded-[10px]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section
        className="grid border-y border-border sm:grid-cols-3"
        aria-label="Integration workspace summary"
      >
        <SummaryValue label="Workspace" value={account.name} />
        <SummaryValue label="Plan" value={account.plan_type} bordered />
        <SummaryValue label="Connection mode" value="Simulated only" bordered />
      </section>

      <section className="space-y-5" aria-labelledby="browse-apps-heading">
        <div>
          <h2
            id="browse-apps-heading"
            className="font-[var(--font-display)] text-2xl font-bold tracking-[-0.03em]"
          >
            Browse apps
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Connections in this public demo are local simulations and never ask
            for credentials.
          </p>
        </div>

        <div className="flex flex-col gap-2 rounded-[10px] border border-border bg-surface p-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search apps and integrations"
              aria-label="Search apps and integrations"
              className="h-9 bg-surface-muted pl-9"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 min-w-44 justify-between bg-surface"
              >
                {category}
                <ChevronDown className="size-3.5" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-52 rounded-[10px] p-1.5"
            >
              {categories.map((option) => (
                <DropdownMenuItem
                  key={option}
                  onSelect={() => setCategory(option)}
                  className="gap-2 rounded-md px-3 py-2"
                >
                  <Check
                    className={`size-3.5 ${category === option ? "opacity-100" : "opacity-0"}`}
                    aria-hidden="true"
                  />
                  {option}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {filteredApps.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredApps.map((app) => {
              const Icon = app.icon;
              const connected = connectedIds.has(app.id);
              return (
                <article
                  key={app.id}
                  className="flex min-h-56 flex-col rounded-[10px] border border-border bg-surface p-5 transition-colors hover:border-text-muted/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-surface-muted">
                      <Icon className="size-5 text-text" aria-hidden="true" />
                    </div>
                    {connected ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-success-border bg-success-soft text-success"
                      >
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                        Connected
                      </Badge>
                    ) : null}
                  </div>
                  <h3 className="mt-5 text-base font-bold">{app.name}</h3>
                  <p className="mt-1 text-xs font-medium text-text-muted">
                    {app.category}
                  </p>
                  <p className="mt-3 flex-1 text-sm leading-6 text-text-muted">
                    {app.description}
                  </p>
                  <Button
                    type="button"
                    variant={connected ? "outline" : "default"}
                    size="sm"
                    className="mt-5 w-full"
                    onClick={() => toggleConnection(app)}
                  >
                    {connected ? "Disconnect" : "Connect in demo"}
                  </Button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[10px] border border-dashed border-border bg-surface px-6 py-12 text-center">
            <p className="text-sm font-semibold">No matching apps</p>
            <p className="mt-2 text-sm text-text-muted">
              Try another search or reset the category filter.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-5"
              onClick={() => {
                setQuery("");
                setCategory("All categories");
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
      </section>

      <details className="group overflow-hidden rounded-[10px] border border-border bg-surface">
        <summary className="relative z-10 flex cursor-pointer list-none items-center justify-between gap-4 p-5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-brand/25">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-surface-muted">
              <Braces className="size-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Developer fixture details</h2>
              <p className="mt-0.5 text-xs text-text-muted">
                Inspect local V4-shaped data and cursor behavior.
              </p>
            </div>
          </div>
          <ChevronDown className="size-4 text-text-muted transition-transform group-open:rotate-180" />
        </summary>

        <div className="border-t border-border">
          <div className="grid border-b border-border sm:grid-cols-3">
            <FixtureMetric icon={FileText} label="Forms" value={formCount} />
            <FixtureMetric
              icon={Users}
              label="Subscribers"
              value={subscribers.data.length}
              bordered
            />
            <FixtureMetric
              icon={Mail}
              label="Broadcasts"
              value={broadcasts.data.length}
              bordered
            />
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-text-muted">
                  Cursor pagination
                </p>
                <h3 className="mt-1 text-lg font-bold">
                  Forms and landing pages
                </h3>
              </div>
              <Badge variant="secondary">2 per page</Badge>
            </div>

            <div className="mt-5 divide-y divide-border border-y border-border">
              {forms.data.map((form) => (
                <article
                  key={form.id}
                  className="flex items-center justify-between gap-4 py-4"
                >
                  <div>
                    <h4 className="text-sm font-semibold">{form.name}</h4>
                    <p className="mt-1 font-mono text-xs text-text-muted">
                      GET /v4/forms · id {form.id}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge variant="outline">{form.type}</Badge>
                    <p className="mt-2 text-xs text-text-muted">
                      {form.archived ? "Archived" : "Active"}
                    </p>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={!forms.pagination.has_previous_page}
                onClick={() =>
                  void loadForms({ before: forms.pagination.start_cursor })
                }
              >
                <ArrowLeft className="size-4" /> Previous
              </Button>
              <p className="hidden font-mono text-[11px] text-text-muted sm:block">
                {forms.pagination.start_cursor} → {forms.pagination.end_cursor}
              </p>
              <Button
                variant="outline"
                size="sm"
                disabled={!forms.pagination.has_next_page}
                onClick={() =>
                  void loadForms({ after: forms.pagination.end_cursor })
                }
              >
                Next <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>

          <div className="grid border-t border-border lg:grid-cols-2">
            <div className="p-5 sm:p-6 lg:border-r lg:border-border">
              <div className="flex items-center gap-2">
                <Blocks className="size-4 text-text-muted" aria-hidden="true" />
                <h3 className="text-sm font-bold">Contract guarantees</h3>
              </div>
              <ul className="mt-4 space-y-3 text-sm text-text-muted">
                {[
                  "V4 root objects and required fields are validated.",
                  "Forward and backward cursors are opaque to consumers.",
                  "401 and 404 responses are never retried.",
                  "429, timeout, and selected 5xx responses stop after three attempts.",
                ].map((item) => (
                  <li key={item} className="flex gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-success"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-success-soft/60 p-5 sm:p-6">
              <CloudOff className="size-5 text-success" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-bold">
                Zero-credential by design
              </h3>
              <p className="mt-2 text-sm leading-6 text-text-muted">
                Every identity uses <code>example.test</code>. The adapter has
                no network transport and live mode fails closed.
              </p>
              <p className="mt-4 font-mono text-xs font-semibold text-success">
                external_requests: false
              </p>
            </div>
          </div>
        </div>
      </details>
    </div>
  );
}

function SummaryValue({
  label,
  value,
  bordered = false,
}: {
  label: string;
  value: string;
  bordered?: boolean;
}) {
  return (
    <div
      className={`py-5 sm:px-6 ${
        bordered ? "border-t border-border sm:border-l sm:border-t-0" : ""
      }`}
    >
      <p className="text-xs font-medium text-text-muted">{label}</p>
      <p className="mt-1.5 text-base font-bold capitalize">{value}</p>
    </div>
  );
}

function FixtureMetric({
  icon: Icon,
  label,
  value,
  bordered = false,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  bordered?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-4 p-5 ${
        bordered ? "border-t border-border sm:border-l sm:border-t-0" : ""
      }`}
    >
      <div>
        <p className="text-xs font-medium text-text-muted">{label}</p>
        <p className="mt-1 text-xl font-bold">{value}</p>
      </div>
      <Icon className="size-4 text-text-muted" aria-hidden="true" />
    </div>
  );
}
