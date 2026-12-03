"use client";

import Link from "next/link";
import {
  ArrowDownUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  List,
  MoreHorizontal,
  Plus,
  Search,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { Subscriber, SubscriberAnalytics } from "@/lib/api";
import type { SubscriberRepository } from "@/lib/services/contracts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import PageHeader from "@/components/shell/PageHeader";
import PageTabsBar from "@/components/shell/PageTabsBar";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

const subscriberTabs = [
  { id: "list", label: "List" },
  { id: "new", label: "New" },
  { id: "total", label: "Total" },
  { id: "sources", label: "Sources" },
  { id: "engagement", label: "Engagement" },
  { id: "deliverability", label: "Deliverability" },
  { id: "purchases", label: "Purchases" },
  { id: "unsubscribes", label: "Unsubscribes" },
] as const;

type SubscriberTab = (typeof subscriberTabs)[number]["id"];
type StatusFilter = "all" | "active" | "unsubscribed" | "bounced";
type BulkAction = "unsubscribe" | "resubscribe" | "delete";
type CollectionSection =
  "Folders" | "Segments" | "Tags" | "Products" | "Subscriber preferences";

type CollectionItem = {
  id: string;
  label: string;
  count: number;
  query?: string;
  status?: StatusFilter;
};

type CollectionGroup = {
  title: CollectionSection;
  items: CollectionItem[];
};

const defaultCollections: CollectionGroup[] = [
  {
    title: "Folders",
    items: [
      { id: "all", label: "All subscribers", count: 4_286 },
      {
        id: "engaged",
        label: "Engaged readers",
        count: 1_234,
        status: "active",
      },
      {
        id: "course-interest",
        label: "Course interest",
        count: 876,
        query: "course",
      },
      {
        id: "newsletter-folder",
        label: "Newsletter",
        count: 2_152,
        query: "Sunday Dispatch",
      },
    ],
  },
  {
    title: "Segments",
    items: [
      {
        id: "design-systems",
        label: "Design systems",
        count: 642,
        query: "design",
      },
      {
        id: "growth-sprint",
        label: "Growth Sprint",
        count: 318,
        query: "growth",
      },
    ],
  },
  {
    title: "Tags",
    items: [
      {
        id: "newsletter-tag",
        label: "Newsletter",
        count: 2_152,
        query: "Sunday Dispatch",
      },
      {
        id: "launch-2026",
        label: "Launch 2026",
        count: 541,
        query: "launch",
      },
      { id: "webinar", label: "Webinar", count: 287, query: "webinar" },
    ],
  },
  {
    title: "Products",
    items: [
      {
        id: "creator-course",
        label: "Creator Course",
        count: 1_024,
        query: "course",
      },
      {
        id: "template-pack",
        label: "Template Pack",
        count: 673,
        query: "template",
      },
    ],
  },
  {
    title: "Subscriber preferences",
    items: [
      {
        id: "email-preferences",
        label: "Email preferences",
        count: 1_987,
      },
    ],
  },
];

const statusLabels: Record<StatusFilter, string> = {
  all: "All subscribers",
  active: "Confirmed",
  unsubscribed: "Unsubscribed",
  bounced: "Bounced",
};

const tabNotes: Partial<Record<SubscriberTab, string>> = {
  new: "Showing subscribers added on the latest day in this demo workspace.",
  total:
    "The complete audience is shown below with lifetime delivery and engagement data.",
  sources:
    "Use the Source column to compare the channels bringing people into your audience.",
  engagement:
    "Open and click rates make your most engaged readers easy to spot.",
  deliverability: "Showing subscribers that need a deliverability review.",
  purchases:
    "Purchase history is available from each subscriber profile in this demo.",
  unsubscribes: "Showing people who have unsubscribed from your audience.",
};

export default function SubscribersWorkspace({
  repository,
  initialInactive = false,
}: {
  repository: SubscriberRepository;
  initialInactive?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<SubscriberTab>("list");
  const [analytics, setAnalytics] = useState<SubscriberAnalytics | null>(null);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    initialInactive ? "active" : "all",
  );
  const [neverEngaged, setNeverEngaged] = useState(initialInactive);
  const [activeCollectionId, setActiveCollectionId] = useState(
    initialInactive ? "" : "all",
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isAnalyticsLoading, setIsAnalyticsLoading] = useState(true);
  const [isListLoading, setIsListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [sortDirection, setSortDirection] = useState<"newest" | "oldest">(
    "newest",
  );
  const [compactRows, setCompactRows] = useState(false);
  const [onlyEngaged, setOnlyEngaged] = useState(false);
  const [onlyClicked, setOnlyClicked] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [collections, setCollections] = useState(defaultCollections);
  const [collectionDialog, setCollectionDialog] =
    useState<CollectionSection | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const perPage = 10;

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setIsAnalyticsLoading(true);
    });
    repository
      .getAnalytics()
      .then((data) => {
        if (active) setAnalytics(data);
      })
      .catch(() => {
        if (active) toast.error("Subscriber metrics could not be loaded");
      })
      .finally(() => {
        if (active) setIsAnalyticsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey, repository]);

  const effectiveStatus = useMemo(() => {
    if (activeTab === "unsubscribes") return "unsubscribed";
    if (activeTab === "deliverability") return "bounced";
    return statusFilter === "all" ? undefined : statusFilter;
  }, [activeTab, statusFilter]);

  const newestDemoDay = analytics?.range.end.slice(0, 10);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setIsListLoading(true);
      setListError(null);
    });
    repository
      .list({
        status: effectiveStatus,
        query: debouncedQuery.trim() || undefined,
        page,
        perPage,
        createdFrom: activeTab === "new" ? newestDemoDay : undefined,
        createdTo: activeTab === "new" ? newestDemoDay : undefined,
        ...(neverEngaged ? { neverEngaged: true } : {}),
      })
      .then((response) => {
        if (!active) return;
        setSubscribers(response.data);
        setTotal(response.meta.total);
        setSelectedIds(new Set());
      })
      .catch(() => {
        if (!active) return;
        setListError("We could not load this subscriber view.");
        setSubscribers([]);
        setTotal(0);
      })
      .finally(() => {
        if (active) setIsListLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    activeTab,
    effectiveStatus,
    newestDemoDay,
    neverEngaged,
    page,
    perPage,
    debouncedQuery,
    refreshKey,
    repository,
  ]);

  const visibleSubscribers = useMemo(() => {
    const filtered = subscribers.filter((subscriber) => {
      if (onlyEngaged && (subscriber.open_count ?? 0) === 0) return false;
      if (onlyClicked && (subscriber.click_count ?? 0) === 0) return false;
      return true;
    });
    return [...filtered].sort((left, right) => {
      const delta = Date.parse(left.created_at) - Date.parse(right.created_at);
      return sortDirection === "newest" ? -delta : delta;
    });
  }, [onlyClicked, onlyEngaged, sortDirection, subscribers]);

  const allSelected =
    visibleSubscribers.length > 0 &&
    visibleSubscribers.every((subscriber) => selectedIds.has(subscriber.id));
  const someSelected = selectedIds.size > 0 && !allSelected;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const pageStart = total === 0 ? 0 : (page - 1) * perPage + 1;
  const pageEnd = Math.min(page * perPage, total);

  const refresh = () => setRefreshKey((current) => current + 1);

  const handleTabChange = (tab: SubscriberTab) => {
    setActiveTab(tab);
    setNeverEngaged(false);
    setPage(1);
    setSelectedIds(new Set());
  };

  const handleImportChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const result = await repository.importCsv(file);
      let message =
        "Import complete: " +
        result.created +
        " added, " +
        result.updated +
        " updated";
      if (result.invalid) message += ", " + result.invalid + " skipped";
      toast.success(message);
      refresh();
    } catch {
      toast.error("Subscriber import failed");
    } finally {
      event.target.value = "";
    }
  };

  const runBulkAction = async (
    action: BulkAction,
    ids: Set<string> = selectedIds,
  ) => {
    if (ids.size === 0) {
      toast.error("Select at least one subscriber");
      return;
    }
    try {
      const result = await repository.bulk({
        action,
        subscriberIds: Array.from(ids),
      });
      const affected = result.deleted ?? result.updated ?? ids.size;
      const noun = affected === 1 ? " subscriber" : " subscribers";
      toast.success(
        action === "delete"
          ? affected + noun + " deleted"
          : affected + noun + " updated",
      );
      setSelectedIds(new Set());
      setDeleteDialogOpen(false);
      refresh();
    } catch {
      toast.error("That subscriber action could not be completed");
    }
  };

  const applyCollection = (item: CollectionItem) => {
    setActiveCollectionId(item.id);
    setQuery(item.query ?? "");
    setStatusFilter(item.status ?? "all");
    setNeverEngaged(false);
    setActiveTab("list");
    setPage(1);
  };

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(
      new Set(visibleSubscribers.map((subscriber) => subscriber.id)),
    );
  };

  const toggleSubscriber = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const groupsWithLiveTotal = collections.map((group) =>
    group.title === "Folders"
      ? {
          ...group,
          items: group.items.map((item) =>
            item.id === "all"
              ? {
                  ...item,
                  count: analytics?.totals.total_subscribers ?? item.count,
                }
              : item,
          ),
        }
      : group,
  );

  return (
    <div className="pb-8">
      <PageHeader
        title="Subscribers"
        subtitle="Understand your audience and manage everyone in one place."
        actions={
          <>
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="size-4" aria-hidden="true" />
              Import
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleImportChange}
            />
            <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <UserPlus className="size-4" aria-hidden="true" />
                  Add subscriber
                </Button>
              </DialogTrigger>
              <DialogContent className="rounded-xl bg-surface sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Add subscriber</DialogTitle>
                  <DialogDescription>
                    Add someone manually to this demo workspace. No external
                    request will be sent.
                  </DialogDescription>
                </DialogHeader>
                <AddSubscriberForm
                  repository={repository}
                  onCreated={() => {
                    setAddDialogOpen(false);
                    refresh();
                  }}
                />
              </DialogContent>
            </Dialog>
          </>
        }
      />

      <div className="mt-8">
        <PageTabsBar
          tabs={[...subscriberTabs]}
          active={activeTab}
          ariaLabel="Subscriber reports"
          onTabChange={(id) => handleTabChange(id as SubscriberTab)}
        />
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0 xl:pr-6">
          <SubscribersMetrics
            analytics={analytics}
            isLoading={isAnalyticsLoading}
          />

          {activeTab !== "list" && tabNotes[activeTab] ? (
            <div className="mb-4 flex items-center justify-between gap-4 rounded-lg border border-brand/30 bg-brand-soft px-4 py-3 text-sm">
              <p className="text-text-muted">
                <span className="font-semibold text-text">
                  {subscriberTabs.find((tab) => tab.id === activeTab)?.label}{" "}
                  view.{" "}
                </span>
                {tabNotes[activeTab]}
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleTabChange("list")}
              >
                Back to list
              </Button>
            </div>
          ) : null}

          {neverEngaged ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted p-3 text-sm">
              <p>
                Showing confirmed subscribers with no recorded opens or clicks.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setNeverEngaged(false);
                  setStatusFilter("all");
                  setPage(1);
                }}
              >
                Clear inactivity filter
              </Button>
            </div>
          ) : null}
          <section
            className="overflow-hidden rounded-[10px] border border-border bg-surface"
            aria-label="Subscriber list"
          >
            <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2.5">
                <Checkbox
                  aria-label="Select all subscribers on this page"
                  checked={someSelected ? "indeterminate" : allSelected}
                  onCheckedChange={toggleAll}
                  className="ml-0.5 size-[18px]"
                />
                <StatusMenu
                  status={statusFilter}
                  onChange={(value) => {
                    setStatusFilter(value);
                    setNeverEngaged(false);
                    setActiveCollectionId("");
                    setActiveTab("list");
                    setPage(1);
                  }}
                />
                <BulkMenu
                  count={selectedIds.size}
                  onAction={(action) => {
                    if (action === "delete") setDeleteDialogOpen(true);
                    else void runBulkAction(action);
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SortMenu value={sortDirection} onChange={setSortDirection} />
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="gap-2">
                      <Filter className="size-4 text-text-muted" />
                      Filter
                      {onlyEngaged || onlyClicked ? (
                        <span className="flex size-5 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-primary">
                          {Number(onlyEngaged) + Number(onlyClicked)}
                        </span>
                      ) : null}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-64 rounded-xl p-4">
                    <p className="text-sm font-semibold">Engagement filters</p>
                    <div className="mt-4 space-y-3">
                      <FilterCheckbox
                        id="only-engaged"
                        label="Has opened an email"
                        checked={onlyEngaged}
                        onCheckedChange={setOnlyEngaged}
                      />
                      <FilterCheckbox
                        id="only-clicked"
                        label="Has clicked an email"
                        checked={onlyClicked}
                        onCheckedChange={setOnlyClicked}
                      />
                    </div>
                  </PopoverContent>
                </Popover>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={
                    compactRows
                      ? "Use comfortable row spacing"
                      : "Use compact row spacing"
                  }
                  aria-pressed={compactRows}
                  onClick={() => setCompactRows((current) => !current)}
                >
                  <List className="size-4" />
                </Button>
              </div>
            </div>

            <SubscribersTable
              subscribers={visibleSubscribers}
              selectedIds={selectedIds}
              isLoading={isListLoading}
              error={listError}
              compactRows={compactRows}
              onToggle={toggleSubscriber}
              onRetry={refresh}
              onAction={async (action, id) => {
                if (action === "delete") {
                  setSelectedIds(new Set([id]));
                  setDeleteDialogOpen(true);
                  return;
                }
                await runBulkAction(action, new Set([id]));
              }}
            />

            <Pagination
              page={page}
              total={total}
              perPage={perPage}
              totalPages={totalPages}
              pageStart={pageStart}
              pageEnd={pageEnd}
              onPageChange={setPage}
            />
          </section>
        </div>

        <SubscribersSidebar
          query={query}
          onQueryChange={(value) => {
            setQuery(value);
            setActiveCollectionId("");
            setPage(1);
          }}
          groups={groupsWithLiveTotal}
          activeId={activeCollectionId}
          onSelect={applyCollection}
          onAdd={setCollectionDialog}
        />
      </div>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="rounded-xl bg-surface sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete selected subscribers?</DialogTitle>
            <DialogDescription>
              This removes {selectedIds.size} subscriber
              {selectedIds.size === 1 ? "" : "s"} from the browser-local demo.
              Reset demo restores the seed data.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void runBulkAction("delete")}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(collectionDialog)}
        onOpenChange={(open) => !open && setCollectionDialog(null)}
      >
        <DialogContent className="rounded-xl bg-surface sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add to {collectionDialog}</DialogTitle>
            <DialogDescription>
              Create a local demo item to test this management flow.
            </DialogDescription>
          </DialogHeader>
          {collectionDialog ? (
            <AddCollectionForm
              section={collectionDialog}
              onAdd={(label) => {
                const id =
                  collectionDialog.toLowerCase().replaceAll(" ", "-") +
                  "-" +
                  Date.now();
                setCollections((current) =>
                  current.map((group) =>
                    group.title === collectionDialog
                      ? {
                          ...group,
                          items: [
                            ...group.items,
                            { id, label, count: 0, query: label },
                          ],
                        }
                      : group,
                  ),
                );
                setCollectionDialog(null);
                toast.success(label + " added to " + collectionDialog);
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SubscribersMetrics({
  analytics,
  isLoading,
}: {
  analytics: SubscriberAnalytics | null;
  isLoading: boolean;
}) {
  const totals = analytics?.totals;
  const metrics = [
    {
      label: "Total subscribers",
      value: totals?.total_subscribers,
      format: formatNumber,
    },
    {
      label: "New today",
      value: totals?.today.new_subscribers,
      format: formatNumber,
      accent: true,
    },
    {
      label: "Emails sent",
      value: totals?.emails_sent,
      format: formatNumber,
    },
    { label: "Opened", value: totals?.open_rate, format: formatPercent },
    { label: "Clicked", value: totals?.click_rate, format: formatPercent },
  ];

  return (
    <section
      className="my-6 grid grid-cols-2 border-y border-border md:grid-cols-5"
      aria-label="Subscriber summary"
    >
      {metrics.map((metric, index) => (
        <div
          key={metric.label}
          className={cn(
            "min-w-0 px-3 py-5 first:pl-0 md:px-5",
            index > 0 && "border-l border-border",
            index === 2 && "border-l-0 md:border-l",
          )}
        >
          <p className="truncate text-xs font-medium text-text-muted">
            {metric.label}
          </p>
          {isLoading || metric.value === undefined || metric.value === null ? (
            <Skeleton className="mt-2 h-8 w-24" />
          ) : (
            <p
              className={cn(
                "mt-1.5 text-[27px] font-semibold leading-none tracking-[-0.03em]",
                metric.accent && "text-success",
              )}
            >
              {metric.format(metric.value)}
            </p>
          )}
        </div>
      ))}
    </section>
  );
}

function StatusMenu({
  status,
  onChange,
}: {
  status: StatusFilter;
  onChange: (status: StatusFilter) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="min-w-40 justify-between gap-4">
          {statusLabels[status]}
          <ChevronDown className="size-3.5 text-text-muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52 rounded-xl p-1.5">
        <DropdownMenuLabel className="px-2.5 py-2 text-xs text-text-muted">
          Subscriber status
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={status}
          onValueChange={(value) => onChange(value as StatusFilter)}
        >
          {Object.entries(statusLabels).map(([value, label]) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              className="rounded-lg py-2.5"
            >
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BulkMenu({
  count,
  onAction,
}: {
  count: number;
  onAction: (action: BulkAction) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="justify-between gap-4"
          disabled={count === 0}
        >
          {count > 0 ? count + " selected" : "Bulk actions"}
          <ChevronDown className="size-3.5 text-text-muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48 rounded-xl p-1.5">
        <DropdownMenuItem
          className="rounded-lg py-2.5"
          onSelect={() => onAction("unsubscribe")}
        >
          Unsubscribe
        </DropdownMenuItem>
        <DropdownMenuItem
          className="rounded-lg py-2.5"
          onSelect={() => onAction("resubscribe")}
        >
          Resubscribe
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="rounded-lg py-2.5 text-danger focus:text-danger"
          onSelect={() => onAction("delete")}
        >
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SortMenu({
  value,
  onChange,
}: {
  value: "newest" | "oldest";
  onChange: (value: "newest" | "oldest") => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2">
          <ArrowDownUp className="size-4 text-text-muted" />
          Date subscribed
          <ChevronDown className="size-3.5 text-text-muted" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 rounded-xl p-1.5">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => onChange(next as "newest" | "oldest")}
        >
          <DropdownMenuRadioItem value="newest" className="rounded-lg py-2.5">
            Newest first
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="oldest" className="rounded-lg py-2.5">
            Oldest first
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SubscribersTable({
  subscribers,
  selectedIds,
  isLoading,
  error,
  compactRows,
  onToggle,
  onRetry,
  onAction,
}: {
  subscribers: Subscriber[];
  selectedIds: Set<string>;
  isLoading: boolean;
  error: string | null;
  compactRows: boolean;
  onToggle: (id: string) => void;
  onRetry: () => void;
  onAction: (action: BulkAction, id: string) => Promise<void>;
}) {
  if (isLoading) {
    return (
      <div
        className="space-y-px"
        role="status"
        aria-label="Loading subscribers"
      >
        {Array.from({ length: 7 }, (_, index) => (
          <div
            key={index}
            className="grid grid-cols-[32px_2fr_1fr_1fr] gap-4 border-b border-border px-4 py-4 last:border-0"
          >
            <Skeleton className="size-4" />
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="flex min-h-72 flex-col items-center justify-center px-6 py-14 text-center"
        role="alert"
      >
        <p className="font-semibold text-text">
          Subscribers are temporarily unavailable
        </p>
        <p className="mt-1 max-w-sm text-sm text-text-muted">{error}</p>
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }

  if (subscribers.length === 0) {
    return (
      <div className="flex min-h-72 flex-col items-center justify-center px-6 py-14 text-center">
        <div className="flex size-11 items-center justify-center rounded-full bg-surface-muted text-text-muted">
          <Search className="size-5" aria-hidden="true" />
        </div>
        <p className="mt-4 font-semibold text-text">No subscribers found</p>
        <p className="mt-1 max-w-sm text-sm text-text-muted">
          Try a broader search, a different status, or return to All
          subscribers.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] table-fixed text-left text-[13px]">
        <thead className="border-b border-border bg-surface-muted/55 text-text-muted">
          <tr>
            <th className="w-12 px-4 py-3">
              <span className="sr-only">Select</span>
            </th>
            <th className="w-[27%] px-3 py-3 font-medium">Subscriber</th>
            <th className="w-[15%] px-3 py-3 font-medium">Date subscribed</th>
            <th className="w-[13%] px-3 py-3 font-medium">Status</th>
            <th className="w-[17%] px-3 py-3 font-medium">Source</th>
            <th className="w-[11%] px-3 py-3 font-medium">Open rate</th>
            <th className="w-[10%] px-3 py-3 font-medium">Click rate</th>
            <th className="w-12 px-3 py-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {subscribers.map((subscriber) => (
            <tr
              key={subscriber.id}
              className="group transition-colors hover:bg-surface-muted/45"
            >
              <td className={cn("px-4", compactRows ? "py-2" : "py-3")}>
                <Checkbox
                  aria-label={"Select " + subscriber.email}
                  checked={selectedIds.has(subscriber.id)}
                  onCheckedChange={() => onToggle(subscriber.id)}
                />
              </td>
              <td className={cn("px-3", compactRows ? "py-2" : "py-3")}>
                <Link
                  href={"/subscribers/" + subscriber.id}
                  className="block rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25"
                >
                  <span className="block truncate font-semibold text-text">
                    {subscriber.name || subscriber.email.split("@")[0]}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-text-muted">
                    {subscriber.email}
                  </span>
                </Link>
              </td>
              <td
                className={cn(
                  "px-3 text-text-muted",
                  compactRows ? "py-2" : "py-3",
                )}
              >
                {format(new Date(subscriber.created_at), "MMM d, yyyy")}
              </td>
              <td className={cn("px-3", compactRows ? "py-2" : "py-3")}>
                <SubscriberStatus status={subscriber.status} />
              </td>
              <td
                className={cn(
                  "truncate px-3 text-text-muted",
                  compactRows ? "py-2" : "py-3",
                )}
                title={subscriber.signup_source ?? undefined}
              >
                {formatSource(subscriber.signup_source)}
              </td>
              <td
                className={cn(
                  "px-3 text-text-muted",
                  compactRows ? "py-2" : "py-3",
                )}
              >
                {formatOptionalPercent(subscriber.open_rate)}
              </td>
              <td
                className={cn(
                  "px-3 text-text-muted",
                  compactRows ? "py-2" : "py-3",
                )}
              >
                {formatOptionalPercent(subscriber.click_rate)}
              </td>
              <td
                className={cn("px-3 text-right", compactRows ? "py-2" : "py-3")}
              >
                <RowActions subscriber={subscriber} onAction={onAction} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RowActions({
  subscriber,
  onAction,
}: {
  subscriber: Subscriber;
  onAction: (action: BulkAction, id: string) => Promise<void>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="rounded-full opacity-70 group-hover:opacity-100 data-[state=open]:bg-surface-muted"
          aria-label={"Actions for " + subscriber.email}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 rounded-xl p-1.5">
        <DropdownMenuItem asChild className="rounded-lg py-2.5">
          <Link href={"/subscribers/" + subscriber.id}>View profile</Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          className="rounded-lg py-2.5"
          onSelect={() =>
            void onAction(
              subscriber.status === "unsubscribed"
                ? "resubscribe"
                : "unsubscribe",
              subscriber.id,
            )
          }
        >
          {subscriber.status === "unsubscribed" ? "Resubscribe" : "Unsubscribe"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="rounded-lg py-2.5 text-danger focus:text-danger"
          onSelect={() => void onAction("delete", subscriber.id)}
        >
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Pagination({
  page,
  total,
  totalPages,
  pageStart,
  pageEnd,
  onPageChange,
}: {
  page: number;
  total: number;
  perPage: number;
  totalPages: number;
  pageStart: number;
  pageEnd: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <span className="text-text-muted">
        Showing {pageStart.toLocaleString()}–{pageEnd.toLocaleString()} of{" "}
        {total.toLocaleString()} subscribers
      </span>
      <nav
        className="flex items-center gap-1.5"
        aria-label="Subscriber pagination"
      >
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <span
          className="flex h-8 min-w-8 items-center justify-center rounded-lg border border-brand/60 bg-brand-soft px-2 font-semibold text-primary"
          aria-current="page"
          aria-label={`Page ${page}`}
        >
          {page}
        </span>
        {page < totalPages ? (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Go to page ${page + 1}`}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          >
            {page + 1}
          </Button>
        ) : null}
        {page + 1 < totalPages ? (
          <span className="px-1 text-text-muted">…</span>
        ) : null}
        {page + 1 < totalPages ? (
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Go to page ${totalPages}`}
            onClick={() => onPageChange(totalPages)}
          >
            {totalPages.toLocaleString()}
          </Button>
        ) : null}
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Next page"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </nav>
    </div>
  );
}

function SubscribersSidebar({
  query,
  onQueryChange,
  groups,
  activeId,
  onSelect,
  onAdd,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  groups: CollectionGroup[];
  activeId: string;
  onSelect: (item: CollectionItem) => void;
  onAdd: (section: CollectionSection) => void;
}) {
  return (
    <aside
      className="mt-6 border-t border-border pt-6 xl:mt-0 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-6"
      aria-label="Subscriber organization"
    >
      <Label htmlFor="subscriber-search" className="sr-only">
        Search subscribers
      </Label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
        <Input
          id="subscriber-search"
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search subscribers"
          className="pl-10 pr-9"
        />
        {query ? (
          <button
            type="button"
            className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-text-muted hover:bg-surface-muted hover:text-text focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25"
            onClick={() => onQueryChange("")}
            aria-label="Clear subscriber search"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>

      <div className="mt-2 divide-y divide-border">
        {groups.map((group) => (
          <section key={group.title} className="py-4 first:pt-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-text">{group.title}</h2>
              <button
                type="button"
                className="flex size-7 items-center justify-center rounded-full text-text-muted hover:bg-surface-muted hover:text-text focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25"
                onClick={() => onAdd(group.title)}
                aria-label={"Add " + group.title.toLowerCase() + " item"}
              >
                <Plus className="size-4" />
              </button>
            </div>
            <div className="mt-2 space-y-0.5">
              {group.items.map((item) => {
                const active = item.id === activeId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect(item)}
                    aria-pressed={active}
                    className={cn(
                      "group flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] text-text-muted transition-colors hover:bg-surface-muted hover:text-text focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
                      active && "bg-brand-soft font-semibold text-text",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {item.label}
                    </span>
                    <span
                      className={cn(
                        "tabular-nums text-xs text-text-muted",
                        active && "text-text-muted",
                      )}
                    >
                      {item.count.toLocaleString()}
                    </span>
                    <ChevronRight className="size-3.5 opacity-55 group-hover:opacity-100" />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </aside>
  );
}

function AddSubscriberForm({
  repository,
  onCreated,
}: {
  repository: SubscriberRepository;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      await repository.create({
        name: name.trim() || undefined,
        email: email.trim(),
      });
      toast.success("Subscriber added");
      onCreated();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Subscriber could not be added",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <Label htmlFor="new-subscriber-name">Name</Label>
        <Input
          id="new-subscriber-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Maya Chen"
          autoComplete="name"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-subscriber-email">Email</Label>
        <Input
          id="new-subscriber-email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="maya@example.com"
          autoComplete="email"
        />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Adding…" : "Add subscriber"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function AddCollectionForm({
  section,
  onAdd,
}: {
  section: CollectionSection;
  onAdd: (label: string) => void;
}) {
  const [label, setLabel] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const value = label.trim();
        if (value) onAdd(value);
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="collection-name">Name</Label>
        <Input
          id="collection-name"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder={"New " + section.toLowerCase() + " item"}
          autoFocus
        />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={!label.trim()}>
          Add
        </Button>
      </DialogFooter>
    </form>
  );
}

function FilterCheckbox({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <Label htmlFor={id} className="cursor-pointer text-sm font-normal">
        {label}
      </Label>
    </div>
  );
}

function SubscriberStatus({ status }: { status?: string | null }) {
  const normalized = status ?? "unknown";
  const label = normalized === "pending_confirmation"
    ? "Awaiting confirmation"
    : statusLabels[normalized as StatusFilter] ?? "Unknown";
  return (
    <span
      className={cn(
        "inline-flex rounded-md border px-2 py-0.5 text-xs font-medium",
        normalized === "active" &&
          "border-success-border bg-success-soft text-success",
        normalized === "unsubscribed" &&
          "border-danger-border bg-danger-soft text-danger",
        normalized === "bounced" &&
          "border-warning-border bg-warning-soft text-warning",
        !["active", "unsubscribed", "bounced"].includes(normalized) &&
          "border-border bg-surface-muted text-text-muted",
      )}
    >
      {label}
    </span>
  );
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatOptionalPercent(value?: number | null) {
  return value === null || value === undefined ? "—" : formatPercent(value);
}

function formatSource(source?: string | null) {
  if (!source) return "Unknown";
  if (source === "Creator growth checklist") return "Landing page";
  if (source === "The Sunday Dispatch") return "Newsletter";
  if (source === "Recommendation network") return "Recommendation";
  if (source === "Five-day creator course") return "Form embed";
  return source;
}
