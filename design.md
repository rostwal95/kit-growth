# Kit Growth product design and architecture

**Current stack:** React 19.3.1, Next.js 16.5.0, TypeScript 6.0.3, Tailwind CSS 4.3.5, and Radix/shadcn UI. Local API mode uses Ruby 4.0.10, Rails 8.1.4.1, Sidekiq, Redis, and PostgreSQL. Cassandra is an optional event-store adapter.

| Document field | Current value |
|---|---|
| Product name | **Kit Growth** |
| Seeded creator workspace | **The Sunday Dispatch** (`sunday-dispatch`) |
| Repository | `kit-growth` |
| Status | Living implementation specification |
| Runtime modes | Full local API product + credential-free browser demo |
| Deployment target | Vercel for `apps/web` demo mode. Rails infrastructure runs locally. |
| Last reviewed | 2026-12-03 |

API mode uses Mailpit for mail delivery, local disk for media, and fixture-backed Unsplash and Kit integrations. Demo mode runs in the browser with deterministic repositories and simulated providers. Both modes support product verification without SaaS credentials.

Exact versions and lockfiles define the supported stack. The runtime pins are Node.js 24.23.0 and Ruby 4.0.10. Rails pins `image_processing` 2.2.2 and configures Active Storage to use MiniMagick. GitHub Actions use full commit SHA pins. [Tech stack](README.md#tech-stack)

## Contents

- [UI Anchors](#1-ui-anchors)
- [UX Design System](#2-ux-design-system-consistency-rules)
- [Architecture and Sequence Tables](#3-architecture-and-sequence-tables)
- [Project and App Codebase Structure](#4-project-and-app-codebase-structure)
- [shadcn/Radix Component Inventory](#5-shadcnradix-component-inventory-exact-filenames)
- [Screen to Route to Component Mapping](#6-screen-to-route-to-component-mapping-exact-filenames)
- [Error, Empty, Loading, and Permission States](#7-error-empty-loading-and-permission-states)
- [API Surface](#8-api-surface-current)
- [PostgreSQL Data Model](#9-postgresql-data-model)
- [Event Store (PostgreSQL + Cassandra)](#10-event-store-postgresql--cassandra)
- [Verification Contract](#11-verification-contract)

---

## 1. UI Anchors

These visual anchors are used for fidelity targets (spacing, tone, interactions).

- Public entry and simulated login
- Product navigation and account controls
- Dashboard overview and activation checklist
- Subscribers workspace
- Growth creation entry, forms, landing pages, and templates
- Recommendations and Creator Profile
- Growth Command Center
- Apps repair review and delivery history
- Public creator profile, landing page, and form

> **Design position:** Use a creator-first hierarchy, compact controls, and familiar navigation. Label synthetic data and simulated actions at the point where people use them.

---

## 2. UX Design System (Consistency Rules)

### 2.1 Visual style

- **Page background:** Warm ivory (`#fffdfa`) across the app shell.
- **Surfaces:** Warm white (`#fffefa`) cards and popovers with muted cream (`#f7f6f2`) secondary regions.
- **Cards:** `10px` radius, `#deded9` border, and a one-pixel optical shadow rather than elevated panels.
- **Primary CTA:** Accessible deep Kit blue (`#00527d`) with white text; hover remains in the same blue family.
- **Brand accent:** Bright blue (`#44b1ff`) for navigation indicators, focus rings, and selected emphasis; pale blue (`#edf8ff`) for soft emphasis.
- **Density:** Compact product controls inside generous page rhythm. Standard content spacing is `space-y-8`, with a responsive `16/24/32px` horizontal shell gutter.

### 2.2 Typography

- **Product UI/body:** Libre Franklin through `--font-sans`, with system-sans fallbacks.
- **Display and page headings:** Inter through `--font-display`; standard page titles are `32px`, bold, and tightly tracked.
- **Editorial/creator options:** Playfair Display, Merriweather, Open Sans, Lato, Roboto, Georgia, Times, Courier, and system choices are available through editor settings.
- **Primary text:** Near-black (`#171717`); **secondary text:** cool muted gray (`#606773`).
- **Rule:** Serif typography belongs to creator/editor content when selected. Product shell headings use the display sans family for cross-screen consistency.

### 2.3 Design tokens (Tailwind CSS variables)

Core tokens from the [web stylesheet](apps/web/app/globals.css).

```css
:root {
  --bg: #fffdfa;
  --surface: #fffefa;
  --surface-muted: #f7f6f2;
  --text: #171717;
  --text-muted: #606773;
  --border: #deded9;
  --primary: #00527d;
  --primary-foreground: #ffffff;
  --accent: #f1f8fd;
  --success: #197a43;
  --success-soft: #eef8f1;
  --success-border: #b9dec7;
  --warning: #9a6100;
  --warning-soft: #fff8e6;
  --warning-border: #efd79b;
  --danger: #bd2c2c;
  --danger-soft: #fff3f2;
  --danger-border: #e6c5c5;
  --brand: #44b1ff;
  --brand-soft: #edf8ff;
  --brand-dark: #00527d;
  --radius: 0.625rem;
}
```

### 2.4 Layout rules (global)

- **App max width:** `max-w-[1600px]` centered shell for data-rich product pages.
- **Page padding:** `px-4 sm:px-6 lg:px-8`, `pt-8`, and `pb-16` in the shared shell.
- **Header pattern:** Sticky `64px` product bar with Kit wordmark, desktop product navigation, command/help/notification controls, and the account menu.
- **Runtime banner:** A compact second row identifies demo/API state; demo mode exposes reset and explains local data/external simulations.
- **Grid layouts:** Responsive grids (`grid-cols-1` -> `md:grid-cols-[240px_1fr]`) for sidebar/content patterns.
- **Sidebars:** `220–240px` on desktop and stacked on narrower layouts.
- **Tabs:** Shared `PageTabsBar` with a bottom border, brand-blue active indicator, and horizontal overflow on small screens.
- **Cards:** `rounded-[10px] border-border bg-surface shadow-card`; template media uses consistent aspect ratios with persistent actions.

### 2.5 Interaction conventions

- **Navigation:** Grow, Send, Automate, Earn, and Learn expose keyboard-accessible Radix navigation menus; mobile uses one product dropdown.
- **Lightweight actions** (Publish/Share, Create menu) are popovers/dropdowns, not full pages.
- **Heavy editors** (Landing page editor, Broadcast editor) are full routes.
- **Settings sub-editors** (Incentive email, domain verification) are dialogs over the settings page.
- **Selectors and menus:** Prefer shared Radix `Select` and `DropdownMenu` wrappers in product surfaces. The Welcome monitor uses labeled native selects for its sample form and sequence.
- **Email formatting:** Broadcast and template editors share `EmailFormattingToolbar`; icon-only controls expose names, pressed states, focus rings, and disabled states consistently.
- **Loading/error/empty:** Each data surface owns a deterministic loading state and a recoverable error or empty state; demo runtime must not expose raw network failures.
- **External effects:** Demo email, webhooks, billing, Kit, media, and public submissions are visibly simulated and remain same-origin.

### 2.6 Product identity and copy

- **Product name:** Kit Growth.
- **Seeded workspace:** The Sunday Dispatch, owned by the simulated creator Alex Morgan.
- **Voice:** Direct, calm, creator-oriented, and explicit about what is simulated.
- **Naming rule:** “Kit Builders” is a legacy repository-era label and should not be introduced into new product UI or documentation. Existing customer-facing occurrences are migration debt.
- **Claims rule:** Never imply that demo records are shared, that fake communications were delivered, or that external Kit credentials are connected.

---

## 3. Architecture and Sequence Tables

### 3.1 High-level system architecture

```mermaid
flowchart LR
    subgraph Hosted["Vercel demo"]
        NextDemo["Next.js and seeded public pages"] --> DemoUI["Browser product UI"]
        DemoUI <--> IndexedDB["IndexedDB workspace state"]
        DemoUI <--> LocalStorage["Per-workflow localStorage"]
    end
    subgraph Local["Local API mode"]
        Web["Next.js and browser client"] --> Rails["Rails API"]
        Rails --> Postgres["PostgreSQL domain records and events"]
        Rails --> Disk["Rails disk media"]
        Rails --> Redis["Redis job queue"]
        Redis --> Sidekiq["Sidekiq workers"]
        Sidekiq <--> Postgres
        Sidekiq --> Mailpit["Mailpit SMTP"]
        Rails -. optional event adapter .-> Cassandra["Cassandra"]
        Sidekiq -. optional event adapter .-> Cassandra
    end
```

| Boundary | Current implementation |
| --- | --- |
| Demo web | Next.js serves seeded public content and loads browser-local product and integration repositories. Vercel hosts this mode. |
| Local API | Next.js calls Rails over HTTP. PostgreSQL stores domain records and is the default event store. |
| Background work | Redis backs Sidekiq. The worker polls PostgreSQL for pending integration attempts and due broadcast batches. |
| Local providers | Mailpit receives email, Rails stores media on disk, and Kit and Unsplash calls use fixtures. |
| Optional event adapter | Cassandra exercises event-store parity in API mode. Certified experiments, both integration-health reports, and signed broadcast engagement use PostgreSQL. |

Docker Compose defines the running local services, including Cassandra for parity testing even when PostgreSQL is selected. The earlier PNG is retained as a historical sketch. [Docker Compose](compose.yml) · [Historical architecture sketch](system_architecture.png)

### 3.2 Email sending pipeline (sequence table)

| Step | Actor | Action | Notes |
|---:|---|---|---|
| 1 | Workspace owner or admin | Reviews a broadcast | `POST /v1/broadcasts/:id/review` returns a revision for the draft and eligible audience |
| 2 | Web | `POST /v1/broadcasts/:id/send` | Includes `Idempotency-Key`, audience, `review_revision`, and an optional future `scheduled_for` |
| 3 | API | Writes batch and recipients in one transaction | Snapshots sender, subject, rendered content, audience, and recipient addresses |
| 4 | API and Sidekiq | Dispatch the batch when due | The API attempts dispatch after commit. The worker recovers due or interrupted batches using dispatch and processing leases. |
| 5 | Sidekiq | Sends approved email through Mailpit | Rechecks active subscriber status and address before SMTP. Eligible connection and temporary failures use bounded retries. Interrupted or ambiguous handoffs remain uncertain. |
| 6 | Mailpit | Captures delivery | Inspect in Mailpit UI |
| 7 | API | Accepts signed open and click observations | The public routes use recipient-bound tokens. Clicks redirect to the approved destination. Workspace admins can also simulate engagement with local Mailpit fixtures. |
| 8 | Sidekiq and PostgreSQL | Write one engagement event per recipient and type | The event advances the recipient’s engagement timestamp and updates rollups. |

An owner or admin can cancel a queued schedule before it starts, returning the broadcast to draft and cancelling queued recipients. Demo schedules settle in browser-local state when Broadcasts is opened after the scheduled time. [Local broadcast examples](docs/rails-api-local.md#create-send-or-schedule-a-broadcast)

### 3.3 Event ingestion pipeline (sequence table)

| Step | Actor | Action | Notes |
|---:|---|---|---|
| 1 | Authenticated API client | `POST /v1/events` | Rails resolves workspace membership from the bearer session and requested workspace. |
| 2 | API | Validates the event envelope | The registry rejects internal events from this route. Rails supplies workspace, actor, and source. |
| 3 | API | Enqueues `IngestEventJob` | A successful enqueue returns `202 Accepted` with the event and job IDs. |
| 4 | Sidekiq | Writes to the selected event store | An identical event retry preserves the original. Reusing an event ID for a different envelope raises an idempotency conflict. |
| 5 | Sidekiq | Projects eligible events | PostgreSQL records one projection per workspace and event in `event_projections`. Registered rollup metrics update `daily_rollups`, and certified engagement advances the subscriber timestamp. |

In the default PostgreSQL path, ingestion holds a shared workspace lock while persisting events and projections. Rollup rebuilds take a conflicting workspace lock before replacing derived values. Server-owned event producers use the same envelope and event store. [Event registry](apps/api/app/services/measurement/event_registry.rb) · [Ingest job](apps/api/app/jobs/ingest_event_job.rb)

### 3.4 Runtime and public-content resolution

The web application supports two explicit modes behind shared `AppServices` contracts:

| Concern | API runtime | Demo runtime |
|---|---|---|
| Environment | `APP_RUNTIME=api`, `NEXT_PUBLIC_APP_RUNTIME=api` | `APP_RUNTIME=demo`, `NEXT_PUBLIC_APP_RUNTIME=demo` |
| Private product data | Rails API and local infrastructure | Versioned IndexedDB state with deterministic in-memory fallback |
| Server-rendered public records | Rails public endpoints | `lib/publicContent.ts` and the deterministic Sunday Dispatch seed |
| Form and landing-page submissions | Rails submission endpoints | Browser-local fake submissions that create local subscribers |
| Capture draft previews | Workspace-scoped Rails records | Browser-local draft snapshots |
| Integration health | Workspace-scoped Rails receipts and attempts, Sidekiq, and PostgreSQL events | Per-workflow `localStorage` for fixture receipts, attempts, and events, with in-memory fallback |
| External providers | Mailpit, local media storage, and fixture Kit data | Deterministic fake mailer, webhook, billing, media, and Kit providers |

Public profile, form, and landing-page routes resolve through `lib/publicContent.ts`. In demo mode, the server reads the seeded profile and published captures while browser mutations stay in local repositories. Unknown handles, unknown IDs, and draft captures return 404. Next.js 16 dynamic parameters are awaited before this lookup.

Public submission components use `GrowthContentRepository` in both modes. API-mode public calls omit bearer credentials and workspace headers. Published captures use structured styling and omit publisher-supplied CSS and header code. Redirects carry no subscriber data.

### 3.5 Deployment architecture

Vercel receives only the prebuilt `apps/web` demo. Rails and its infrastructure stay local.

| Gate | Preview pull request | Protected production branch |
|---|---|---|
| Workflow | `.github/workflows/deploy-preview.yml` | `.github/workflows/deploy-production.yml` |
| Trigger and proof | Internal PR to `main` passes web checks and desktop/mobile browser journeys | Successful CI on `main` or manual dispatch on `main`. Verify the exact current SHA against full CI. |
| Build | Credential-free runner archives only the prebuilt preview | Credential-free runner archives only the prebuilt production output |
| Publisher | Fresh runner uses the trusted base revision's scripts and the `preview` GitHub environment | Fresh runner uses the verified candidate's scripts and the `production` GitHub environment |
| Hosted checks | Verify protected routes and headers, raw poster bytes, and the candidate commit marker | Verify protected smoke and staged browser journeys. Recheck current `main` and full CI before promotion, then verify the public alias. |

Scope Vercel upload credentials to the publishing step and scope protection-bypass credentials to hosted checks. Protected browser tests exchange the bypass credential for a deployment-scoped cookie and disable tracing. The runbook records local, preview, and production evidence separately. [Deployment runbook](docs/deployment-runbook.md)

### 3.6 Welcome Sequence Health and repair replay

1. The operator connects a sample account and configures either a signup form and sequence or a checkout product and buyer tag. The workflows have separate monitors and connection IDs. API mode commits a receipt and pending attempt to PostgreSQL and pins fixture body bytes, version, and SHA-256. The browser demo stores the equivalent state locally.
2. Rails attempts dispatch after commit. A Sidekiq recovery poll checks for missed enqueues every five seconds, with a 12-second dispatch lease. An attempt that stays queued for 45 seconds becomes failed and replayable. A late worker leaves a terminal attempt intact.
3. The fixture worker validates timestamped signatures and derives event IDs from the connection and provider event ID. The report reads the existing `events` table and scopes by workspace, workflow source, connection, and selected pair.
4. Welcome counts the earliest opt-in per subscriber. Purchase-to-Tag counts the earliest observation per order, including separate orders by one buyer. Each input becomes eligible once its full 24-hour window closes, and the matching enrollment or tag counts when observed within that window. The UI shows pending inputs, counts, coverage, median delay, and freshness.
5. The operator reviews the recorded patch and independent fixture results. Approval pins a repair plan linked to the original receipt, connection, and verified evidence digest. A successful fixture restores the acknowledgement and moves the sample from one of three to two of three. Persistent rate limiting leaves coverage unchanged. The repair receipt retains the before and after counts, resolved bodies, and lookup trace.
6. Replay of a successful repair uses the stored fixture bodies and skips the two duplicate events. Paused or otherwise inactive connections block fixture processing. Resume and replay are available from the monitor, and reconnecting after disconnect creates a new connection scope.

The independent Ruby evaluation uses the same response parser, retry policy, and manifest for the welcome lookup variants and the tag-to-automation fixture. The recorded baseline fails all three wire cases, and the candidate passes all three. The virtual HTTP retry clock, recorded repair interval, and Operations recovery and review durations measure separate outcomes. [Integration ADR](docs/adr/0001-credential-free-integration-processing.md) · [Repair walkthrough](docs/kit-rate-limit-maintenance.md)

---

## 4. Project and App Codebase Structure

### 4.1 Project/folder structure (monorepo)

```text
.
├─ compose.yml                 # Docker Compose for web, api, sidekiq, postgres, redis, event store
├─ Makefile                    # Common dev tasks (setup, build, test)
├─ README.md                   # Project overview
├─ design.md                   # Design doc
├─ system_architecture.png     # Historical architecture sketch
├─ apps/
│  ├─ api/                     # Rails API app (JSON, Sidekiq, Redis, PostgreSQL, event store)
│  └─ web/                     # Next.js 16 + React 19 app (App Router, Tailwind, Radix/shadcn)
├─ docker/                     # Local service configs (event store, mocks)
├─ docs/                       # Roadmap, ADR, repair walkthrough, and deployment runbook
└─ scripts/                    # Local journeys, fixture evaluation, and release gates
```

**Implemented product surface**
- **Frontend (`apps/web`):** Dashboard, subscribers, landing pages, forms, broadcasts, sequences, recommendations, templates, settings, integrations, notifications, onboarding, and supporting pages for learn/earn/automations.
- **Backend (`apps/api`):** Users, sessions, workspaces, subscribers (analytics/export/import/bulk), tags, segments, forms + landing pages (CRUD + publish), broadcasts (send pipeline + idempotency), templates, recommendations, sequences, media assets, notifications, settings, integrations, webhooks, and event ingestion.
- **Demo flows:** `scripts/demo_flow.sh` provisions the full API-backed workspace. The web-only demo seeds the Sunday Dispatch workspace without infrastructure or credentials.

**Monorepo boundaries**
- `apps/api` owns business logic, persistence, jobs, and integrations.
- `apps/web` owns UI, client state, and app shell composition.
- `apps/web/lib/services/*` owns runtime-neutral contracts plus API/demo adapters.
- `apps/web/lib/publicContent.ts` owns server-safe public-record resolution across API and demo modes.
- Docker services in `compose.yml` are the source of truth for local infra.

### 4.2 Next.js route groups

- `apps/web/app/(onboarding)/...` - signup + onboarding flow
- `apps/web/app/(app)/...` - authenticated app shell
- `apps/web/app/(public)/...` - credential-free creator profile and published capture pages (`/[handle]`, `/p/[slug]`, `/forms/[id]`). The landing page route accepts a stable API publication reference in the `[slug]` segment.

### 4.3 Component folder conventions

- `apps/web/components/shell/*` - app shell, nav, header, layout primitives
- `apps/web/components/states/*` - error/empty/loading/permission screens
- `apps/web/components/<domain>/*` - feature components (dashboard, subscribers, grow, send...)
- `apps/web/components/ui/*` - shadcn UI primitives (generated)
- `apps/web/lib/*` - API client, runtime selection, public-content resolver, service contracts/adapters, demo seed/store, editor helpers, fonts, form fields, and shared utilities

### 4.4 Rails app structure (backend)

- `apps/api/app/controllers` - JSON controllers and versioned routes (`V1::...`)
- `apps/api/app/models` - core domain models + query scopes
- `apps/api/app/services` - domain services (broadcast rendering, segments, grow, event store, rollups)
- `apps/api/app/jobs` - Sidekiq jobs (sends, rollups, imports, cleanup)
- `apps/api/app/serializers` - JSON serializers for API responses

---

## 5. shadcn/Radix Component Inventory (Exact Filenames)

These are the canonical shadcn-style wrapper files in `apps/web/components/ui/`:

| UI Component | Radix primitive | File | Status |
|---|---|---|---|
| Button | - | `components/ui/button.tsx` | Installed |
| Card | - | `components/ui/card.tsx` | Installed |
| Dialog | `@radix-ui/react-dialog` | `components/ui/dialog.tsx` | Installed |
| DropdownMenu | `@radix-ui/react-dropdown-menu` | `components/ui/dropdown-menu.tsx` | Installed |
| Input | - | `components/ui/input.tsx` | Installed |
| Label | `@radix-ui/react-label` | `components/ui/label.tsx` | Installed |
| NavigationMenu | `@radix-ui/react-navigation-menu` | `components/ui/navigation-menu.tsx` | Installed |
| Popover | `@radix-ui/react-popover` | `components/ui/popover.tsx` | Installed |
| Switch | `@radix-ui/react-switch` | `components/ui/switch.tsx` | Installed |
| Tabs | `@radix-ui/react-tabs` | `components/ui/tabs.tsx` | Installed |
| Select | `@radix-ui/react-select` | `components/ui/select.tsx` | Installed |
| Checkbox | `@radix-ui/react-checkbox` | `components/ui/checkbox.tsx` | Installed |
| Toggle | - | `components/ui/toggle.tsx` | Installed |
| ToggleGroup | `@radix-ui/react-toggle-group` | `components/ui/toggle-group.tsx` | Installed |
| Slider | `@radix-ui/react-slider` | `components/ui/slider.tsx` | Installed |
| Textarea | - | `components/ui/textarea.tsx` | Installed |
| Separator | `@radix-ui/react-separator` | `components/ui/separator.tsx` | Installed |
| ScrollArea | `@radix-ui/react-scroll-area` | `components/ui/scroll-area.tsx` | Installed |
| Table | - | `components/ui/table.tsx` | Installed |
| Badge | - | `components/ui/badge.tsx` | Installed |
| Skeleton | - | `components/ui/skeleton.tsx` | Installed |
| Sonner Toast | - | `components/ui/sonner.tsx` | Installed |
| Calendar | - | `components/ui/calendar.tsx` | Installed |
| Sheet | `@radix-ui/react-dialog` | `components/ui/sheet.tsx` | Installed |
| Command | `cmdk` | `components/ui/command.tsx` | Installed |
| RadioGroup | `@radix-ui/react-radio-group` | `components/ui/radio-group.tsx` | Installed |
| Tooltip | - | `components/ui/tooltip.tsx` | Installed |

**Additional custom UI primitives:**
- `components/ui/metric-card.tsx` (standard KPI cards)

---

## 6. Screen to Route to Component Mapping (Exact Filenames)

All routes below assume the authenticated shell unless noted.

### 6.1 Public Entry, Demo Bootstrap, and Global App Shell

**Entry routes:**
- `apps/web/app/page.tsx` renders `components/demo/DemoLandingPage.tsx` in demo mode and redirects to the dashboard in API mode.
- `apps/web/app/(onboarding)/signup/page.tsx` provides simulated demo authentication or the API-backed signup/login path.
- Signup and onboarding share `components/onboarding/WorkspacePreview.tsx`, a 960 × 720 screenshot of the Sunday Dispatch workspace at `/onboarding/video-preview.png?v=workspace-2`. The onboarding step indicator exposes the current step and supports keyboard navigation.
- `apps/web/app/demo/page.tsx` renders `components/demo/DemoBootstrap.tsx`, initializes deterministic browser state, and navigates to the seeded dashboard with a watchdog fallback.

**Route layout:** `apps/web/app/(app)/layout.tsx`

**Shell components:**
- `components/shell/AppShell.tsx`
- `components/shell/ProductTopNav.tsx` (canonical shared desktop/mobile shell)
- `components/shell/TopNav.tsx` and `components/demo/DemoTopNav.tsx` (runtime wrappers)
- `components/shell/MainNav.tsx`
- `components/demo/DemoModeBanner.tsx`
- `components/shell/ApiStatusBanner.tsx`
- `components/command/CommandMenu.tsx`
- `components/shell/NotificationsPopover.tsx`
- `components/shell/AccountMenu.tsx`
- `components/shell/PageHeader.tsx`
- `components/shell/PageTabsBar.tsx`
- `components/shell/Breadcrumbs.tsx`

**Identity contract:**
- Root metadata uses “Kit Growth.”
- Product-shell wordmark is “Kit,” with a “Demo” badge only in demo mode.
- The public entry still shows the legacy “Builders” badge next to the Kit wordmark. Product metadata and documentation use Kit Growth.

**Radix/shadcn used:** navigation-menu, dropdown-menu, popover, badge, button, separator

### 6.2 Dashboard and Growth Command Center

**Routes:**
- `apps/web/app/(app)/dashboard/page.tsx`
- `apps/web/app/(app)/dashboard/insights/page.tsx`

**Components:**
- `components/demo/DemoDashboard.tsx`
- `components/dashboard/ApiDashboard.tsx`
- `components/dashboard/DashboardOverview.tsx`
- `components/dashboard/DashboardKpiRow.tsx`
- `components/dashboard/TopFormsDonut.tsx`
- `components/dashboard/RecentSubscribersList.tsx`
- `components/dashboard/RecentBroadcastChart.tsx`
- `components/dashboard/SubscriberScoringChart.tsx`
- `components/dashboard/EmailPerformanceSummary.tsx`
- `components/experiments/ActivationChecklist.tsx`
- `components/growth/GrowthCommandCenter.tsx`
- `components/growth/PortfolioReuseLab.tsx`

**Behavior:**
- Dashboard data resolves through `AppServices.dashboard` in both runtimes.
- The public entry and Dashboard link to `/automations/integrations?app=welcome-sequence-health`. The Apps header links to the monitor on the same screen.
- The Growth Command Center supports deterministic creator scenarios and 7/30/90-day analysis windows.
- Funnel, cohort, opportunity, experiment/readout, and portfolio simulations remain traceable to the shared growth service boundary.
- Command Center loading, empty, error, permission, and stale states are directly testable through route state.

**States:**
- `components/states/DashboardLoading.tsx`
- `components/states/DashboardEmpty.tsx`
- `components/states/DashboardError.tsx`
- `components/states/PermissionDenied.tsx`

**Data dependencies**
- API: `GET /v1/dashboard`, `GET /v1/analytics/broadcasts`, `GET /v1/analytics/broadcasts/latest`
- PostgreSQL tables: `workspaces`, `subscribers`, `broadcasts`, `broadcast_send_batches`, `purchases`, `daily_rollups`
- PostgreSQL `events` supply recorded activation milestones and recent email engagement. The Cassandra adapter covers generic event-store compatibility, with certified activation and integration-health metrics on PostgreSQL.

### 6.3 Subscribers (Overview + List)

**Route:** `apps/web/app/(app)/grow/subscribers/page.tsx`

**Components:**
- `components/subscribers/SubscribersWorkspace.tsx`
- `components/subscribers/SubscribersDashboard.tsx`
- `components/subscribers/SubscribersChartSection.tsx`
- `components/subscribers/SubscribersStats.tsx`
- `components/subscribers/SubscriberTable.tsx`
- `components/subscribers/SubscriberFiltersBar.tsx`
- `components/subscribers/BulkActionsBar.tsx`
- `components/subscribers/SegmentDropdown.tsx`

**States:**
- `components/states/SubscribersLoading.tsx`
- `components/states/SubscribersEmpty.tsx`
- `components/states/SubscribersError.tsx`
- `components/states/PermissionDenied.tsx`

### 6.4 Subscriber Profile

**Route:** `apps/web/app/(app)/subscribers/[id]/page.tsx`

**Components:**
- `components/subscribers/profile/ProfileHeader.tsx`
- `components/subscribers/profile/ProfileCard.tsx`
- `components/subscribers/profile/CustomFieldsPanel.tsx`
- `components/subscribers/profile/TagChips.tsx`
- `components/subscribers/profile/SegmentChips.tsx`
- `components/subscribers/profile/EmailHistoryTable.tsx`
- `components/subscribers/profile/AutomationParticipation.tsx`
- `components/subscribers/profile/PurchaseHistory.tsx`

### 6.5 Tags and Segments

**Route:** `apps/web/app/(app)/subscribers/segments/page.tsx`

**Components:**
- `components/segments/TagListPanel.tsx`
- `components/segments/SegmentListPanel.tsx`
- `components/segments/SegmentEditorDialog.tsx`
- `components/segments/RuleBuilder.tsx`
- `components/segments/RulePreviewCount.tsx`

**Backend wiring:**
- `GET /v1/tags`, `POST /v1/tags`, `PATCH /v1/tags/:id`, `DELETE /v1/tags/:id`
- `GET /v1/segments`, `POST /v1/segments`, `PATCH /v1/segments/:id`, `POST /v1/segments/preview`

### 6.6 Landing Pages, Forms, and Reports

**Routes:**
- `apps/web/app/(app)/grow/landing-pages/page.tsx`
- `apps/web/app/(app)/grow/forms/page.tsx`
- `apps/web/app/(app)/grow/forms/reports/page.tsx`

**Components:**
- `components/grow/GrowLandingPagesDashboard.tsx`
- `components/grow/GrowContentControls.tsx`
- `components/grow/GrowChartCard.tsx`
- `components/grow/GrowContentTable.tsx`
- `components/grow/DateRangePicker.tsx`
- `components/grow/SortAndViewToggle.tsx`
- `components/grow/CreateContentButton.tsx`
- `components/grow/forms/FormsDashboard.tsx`
- `components/grow/forms/FormsClient.tsx`
- `components/grow/forms/FormsKpiRow.tsx`
- `components/grow/forms/FormsChartCard.tsx`
- `components/grow/forms/FormsFiltersBar.tsx`
- `components/grow/forms/FormsTable.tsx`

**States:**
- `components/states/LandingPagesFormsLoading.tsx`
- `components/states/LandingPagesFormsEmpty.tsx`
- `components/states/LandingPagesFormsError.tsx`

**Data dependencies**
- API: `GET /v1/grow/content?type=landing_page|form&start=YYYY-MM-DD&end=YYYY-MM-DD`
- PostgreSQL: `forms`, `landing_pages`, `form_submissions`, `daily_rollups`
- The report reads `grow_subscribers`, `grow_visitors`, and per-capture metrics from `daily_rollups`. A new published-capture submission increments subscriber totals through the capture service. [Capture submission](apps/api/app/services/captures/submission.rb) · [Report](apps/api/app/services/grow/content_report.rb)

### 6.7 Capture Type Selection Wizard (Form vs Landing Page)

**Routes:**
- `apps/web/app/(app)/grow/new/page.tsx`
- `apps/web/app/(app)/grow/landing-pages/new/page.tsx`

**Components:**
- `components/grow/wizard/WizardHeader.tsx`
- `components/grow/wizard/CaptureTypeCard.tsx`
- `components/grow/wizard/DisplayFormatTile.tsx`
- `components/grow/wizard/TemplatePickerStep.tsx`

### 6.8 Template Library

**Route:** `apps/web/app/(app)/grow/templates/page.tsx`

**Components:**
- `components/grow/TemplateSidebar.tsx`
- `components/grow/TemplateGrid.tsx`

**Behavior:**
- Filters are driven by categories derived from loaded templates.
- Choose creates a browser-local or API-backed landing page from the template document and opens its editor.
- `components/grow/TemplateArtwork.tsx` renders seeded previews from their own template documents. The card opens a preview dialog. The `apps/web/app/(app)/grow/templates/[id]/preview/page.tsx` route renders template structure and details from a direct link.
- Loading, empty, missing-preview, and creation-failure states use product-system feedback rather than raw fetch errors.

**Data dependencies**
- `GET /v1/templates?type=landing_page`
- `GET /v1/templates/:id`
- `GET /v1/unsplash/search`

### 6.9 Form Editor

**Route:** `apps/web/app/(app)/grow/forms/[id]/edit/page.tsx`

**Components:**
- `components/editor/FormEditorShell.tsx`
- `components/editor/EditorTopBar.tsx`
- `components/editor/EditorCanvas.tsx`
- `components/editor/EditorBlockPalette.tsx`
- `components/editor/RightSidebar/ContextSidebar.tsx`
- `components/editor/settings/SettingsDrawer.tsx`
- `components/editor/settings/IncentiveEmailModal.tsx`
- `components/editor/reports/ReportsDrawer.tsx`
- `components/editor/publish/PublishPopover.tsx`
- `components/share/EmbedDialog.tsx`

The form and landing-page preview routes share `components/editor/SavedCapturePreview.tsx`. Demo previews stay browser-local. API previews read saved records through the authenticated workspace repository.

### 6.10 Landing Page Editor

**Route:** `apps/web/app/(app)/grow/landing-pages/[id]/edit/page.tsx`

**Top bar:**
- Editable breadcrumbs + page name
- Tab switcher: Landing page vs Thank you page
- Action buttons: Preview, Reports, Settings, Save, Publish

**Components:**
- `components/editor/LandingPageEditorShell.tsx`
- `components/editor/EditorTopBar.tsx`
- `components/editor/EditorCanvas.tsx`
- `components/editor/RightSidebar/ContextSidebar.tsx`
- `components/editor/LandingPagePreview.tsx`
- `components/editor/reports/ReportsDrawer.tsx`
- `components/editor/settings/SettingsDrawer.tsx`
- `components/editor/settings/IncentiveEmailModal.tsx`
- `components/editor/publish/PublishPopover.tsx`
- `components/share/EmbedDialog.tsx`

**Context sidebar modes**
- Global styles (heading and body fonts, background color and opacity, card color)
- Image, gallery, form, and features panels depending on selected block

**Advanced settings behavior**
- Return visitor behavior: show form, hide form, or replace form with custom content.
- Post-submission behavior can show a message, show the thank-you page, or follow an allowed URL.
- Public rendering uses structured settings. Existing saved analytics IDs, custom header code, and custom CSS are excluded from public rendering.

**Block content storage**
Landing page content is stored in `settings.editor.content` so the preview and editor use the same data.
Example shape:
```json
{
  "hero": { "headline": "...", "subhead": "..." },
  "text": { "body": "..." },
  "features": { "items": [{ "title": "...", "text": "..." }] },
  "image": { "url": "...", "alt": "..." },
  "gallery": {
    "layout": "grid",
    "columns": 3,
    "rounded": "small",
    "crop": "square",
    "images": [{ "url": "...", "alt": "...", "caption": "...", "href": "..." }]
  },
  "testimonials": { "items": [{ "quote": "...", "name": "...", "role": "..." }] },
  "form": { "ctaLabel": "..." },
  "social": { "heading": "...", "platforms": [{ "label": "...", "url": "..." }] },
  "links": { "heading": "...", "items": [{ "label": "...", "url": "..." }] },
  "newsletter": { "heading": "...", "items": [{ "title": "...", "excerpt": "...", "date": "...", "url": "..." }] },
  "instagram": { "heading": "...", "images": [{ "url": "...", "alt": "...", "href": "..." }] }
}
```
Thank-you page content lives in `settings.editor.thankYouContent` with the same shape.

### 6.11 Media Assets (Uploads + Unsplash fixtures)

**Backend wiring**
- `GET /v1/media_assets`, `POST /v1/media_assets`
- `GET /v1/unsplash/search`

**Usage**
- Editor background uploads use `/v1/media_assets`.
- Raster images can render inline. Other file types download as attachments with `application/octet-stream`.
- Template creation uses Unsplash fixtures for sample imagery.

### 6.12 Reports Drawer (Editors)

**Component:** `components/editor/reports/ReportsDrawer.tsx`

**Used by:** `components/editor/EditorTopBar.tsx`

**Data dependencies**
- `GET /v1/landing_pages/:id/reports`
- `GET /v1/forms/:id/reports`

### 6.13 Broadcasts List

**Route:** `apps/web/app/(app)/send/broadcasts/page.tsx`

**Components:**
- `components/send/broadcasts/BroadcastKpiRow.tsx`
- `components/send/broadcasts/BroadcastPerformanceCard.tsx`
- `components/send/broadcasts/BroadcastFiltersBar.tsx`
- `components/send/broadcasts/BroadcastsTable.tsx`

**Data dependencies**
- API: `GET /v1/broadcasts`, `GET /v1/analytics/broadcasts?start=&end=`, `GET /v1/analytics/broadcasts/latest`
- Mutations: `DELETE /v1/broadcasts/:id`

### 6.14 Broadcast Editor

**Route:** `apps/web/app/(app)/send/broadcasts/[id]/edit/page.tsx`

**Components:**
- `components/editor/email/EmailEditor.tsx`
- `components/editor/email/EmailFormattingToolbar.tsx`
- `components/editor/email/SubjectLineInput.tsx`
- `components/editor/email/EditorSidebar.tsx`

On phones, the editor actions wrap onto their own row and the message settings stack below the editor. The publish review also gives its actions a separate row at narrow widths.

### 6.15 Broadcast Publish & Share

**Route:** `apps/web/app/(app)/send/broadcasts/[id]/publish/page.tsx`

**Components:**
- `components/broadcasts/publish/AudienceBuilder.tsx`
- `components/broadcasts/publish/SchedulePicker.tsx`

**Backend wiring:**
- Review gives the creator the rendered email, sender details, recipient count, and a revision for the draft and eligible audience. Sending requires the revision, selected audience, and `Idempotency-Key`. Pass an optional future ISO 8601 `scheduled_for` with a time zone.
- The revision prevents approval after content or audience changes. Scheduled approval retains the reviewed content and recipient snapshot. The delivery job checks current consent and address before each SMTP handoff. It safely retries connection failures and records delivery as uncertain when the handoff outcome is unknown.

### 6.16 Sequences

**Routes:**
- `apps/web/app/(app)/automations/sequences/page.tsx`
- `apps/web/app/(app)/automations/sequences/new/page.tsx`
- `apps/web/app/(app)/automations/sequences/[id]/page.tsx`

**Backend wiring:**
- `GET /v1/sequences`, `POST /v1/sequences`, `GET /v1/sequences/:id`, `PATCH /v1/sequences/:id`, `DELETE /v1/sequences/:id`

### 6.17 Visual Automations

**Route:** `apps/web/app/(app)/automations/visual/page.tsx`

**Status:** Deliberate roadmap stub. It renders a “coming soon” state inside the product shell and is not counted as a completed workflow.

### 6.18 Creator Profile (Public Mini-site)

**Routes (public):**
- `apps/web/app/(public)/[handle]/page.tsx`
- Canonical seeded URL: `/sunday-dispatch`

**Routes (editor):**
- `apps/web/app/(app)/grow/profile/page.tsx`
- `apps/web/app/(app)/grow/profile/reports/page.tsx`

**Components:**
- `components/profile/CreatorProfileEditor.tsx`

**Public capture routes:**
- `apps/web/app/(public)/p/[slug]/page.tsx` serves `/p/sunday-dispatch` in the seeded demo and `/p/~<landing page UUID>` for API-published landing pages.
- `apps/web/app/(public)/forms/[id]/page.tsx` -> `/forms/demo-form-activation`
- `components/editor/LandingPagePreview.tsx` renders and submits a published landing page.
- `components/forms/PublicForm.tsx` renders and submits a published form with programmatically associated labels.

**Runtime behavior:**
- `lib/publicContent.ts` resolves creator profiles, published landing pages, and published forms.
- API mode delegates reads to the Rails public endpoints below.
- Unique historical landing-page slugs stay bound to the published record that owned them at migration. Ambiguous historical links must be replaced with the canonical share URL.
- Demo mode reads the deterministic Sunday Dispatch seed on the server and makes no Rails request.
- Demo form and landing-page submissions use `AppServices.growthContent`, persist fake subscribers in browser-local state, and make no external request.
- Draft landing pages and missing public records return the standard Next.js 404.
- Dynamic `params` are awaited as required by Next.js 16.

**Backend wiring:**
- `GET /v1/creator_profile`
- `PATCH /v1/creator_profile`
- `GET /v1/creator_profile/reports`
- `GET /v1/public/creator_profiles/:handle`

### 6.19 Recommendations

**Route:** `apps/web/app/(app)/grow/recommendations/page.tsx`

**Components:**
- `components/grow/recommendations/RecommendationsStats.tsx`
- `components/grow/recommendations/RecommendationsList.tsx`
- `components/grow/recommendations/RecommendationsTabs.tsx`
- `components/grow/recommendations/AddRecommendationModal.tsx`
- `components/grow/recommendations/RecommendationsSettingsModal.tsx`

**Data dependencies**
- `GET /v1/recommendations`
- `GET /v1/analytics/recommendations?start=&end=`

### 6.20 Settings

**Routes:**
- `apps/web/app/(app)/settings/page.tsx`
- `apps/web/app/(app)/settings/domains/page.tsx`
- `apps/web/app/(app)/settings/billing/page.tsx`
- `apps/web/app/(app)/settings/team/page.tsx`

**Components:**
- `components/settings/SettingsNav.tsx`
- `components/settings/SettingsShell.tsx`
- `components/settings/DomainSettingsForm.tsx`
- `components/settings/SeoAnalyticsPanel.tsx`
- `components/settings/IncentiveEmailDialog.tsx`

### 6.21 Global Command Menu (Cmd+K)

**Component:** `components/command/CommandMenu.tsx`

Actions:
- Jump to subscribers
- Create broadcast/form/landing page
- Switch workspace
- Search docs/help

### 6.22 Commerce (Earn)

**Routes:**
- `apps/web/app/(app)/earn/products/page.tsx`
- `apps/web/app/(app)/earn/payouts/page.tsx`
- `apps/web/app/(app)/earn/tip-jar/page.tsx`

**Components:**
- `components/shell/PageHeader.tsx`
- `components/states/EmptyState.tsx`
- `components/states/PermissionDenied.tsx`

### 6.23 Notifications & Inbox

**Popover (global):** `components/shell/NotificationsPopover.tsx`

**Route:** `apps/web/app/(app)/notifications/page.tsx`

**Components:**
- `components/notifications/NotificationList.tsx`
- `components/notifications/NotificationRow.tsx`
- `components/notifications/NotificationsEmpty.tsx`

**Backend wiring:**
- `GET /v1/notifications`
- `PATCH /v1/notifications/:id`
- `POST /v1/notifications/clear`

### 6.24 Embed & Share

**Components:**
- `components/share/EmbedDialog.tsx`
- `components/share/SharePanel.tsx`
- `components/share/CopyField.tsx`

**Backend wiring:**
- `GET /v1/public/creator_profiles/:handle`
- `GET /v1/public/landing_pages/:reference` uses `~<landing page UUID>` or a bound historical slug
- `GET /v1/public/forms/:id`

In demo mode these frontend routes use `lib/publicContent.ts`; the Rails endpoints are not called.

### 6.25 Apps & Integrations

The Apps route is `/automations/integrations`. The route page selects Welcome Sequence Health, Purchase-to-Tag Health, or Operations from the `app` query parameter. `KitFixtureExplorer` wraps the selected surface with the synthetic app catalog. `IntegrationHealth` renders either monitor and opens `MaintenanceDrill` for review. `AppsOperations` compares delivery and recovery across the workflows. [Route page](apps/web/app/%28app%29/automations/integrations/page.tsx) · [Fixture explorer](apps/web/components/integrations/KitFixtureExplorer.tsx) · [Integration monitor](apps/web/components/integrations/IntegrationHealth.tsx) · [Repair review](apps/web/components/integrations/MaintenanceDrill.tsx) · [Operations](apps/web/components/integrations/AppsOperations.tsx)

Connect the sample account and select a form and sequence. Simulate a signup to review a missed enrollment. The approval panel starts with the diagnosis and patch summary. **View source diff** and **Independent evaluation evidence** disclose the underlying changes and fixture results. Recorded repair time uses the timestamps of the observed failing and passing runs. Reviewer time measures the current approval separately. Declining leaves the measured outcome intact. Approval replays the original signup, and **View replay result** opens the result after processing. Delivery history records the result and supports another replay. The same screen supports pause, resume, and disconnect. [Repair walkthrough](docs/kit-rate-limit-maintenance.md)

**Integration settings route:** `apps/web/app/(app)/settings/integrations/page.tsx`

**Components:**
- `components/integrations/IntegrationsGrid.tsx`
- `components/integrations/IntegrationCard.tsx`
- `components/integrations/ConnectIntegrationDialog.tsx`
- `components/integrations/WebhookEndpointsTable.tsx`

**Integration settings endpoints:**
- `GET /v1/integrations`
- `POST /v1/integrations/:id/connect`
- `GET /v1/webhook_endpoints`
- `POST /v1/webhook_endpoints`
- `PATCH /v1/webhook_endpoints/:id`
- `DELETE /v1/webhook_endpoints/:id`

### 6.26 Supporting navigation routes

**Send templates**
- Route: `apps/web/app/(app)/send/templates/page.tsx`
- Components: `components/editor/email/EmailEditor.tsx`, `components/editor/email/EmailFormattingToolbar.tsx`, `components/editor/email/EditorSidebar.tsx`, `components/editor/email/SubjectLineInput.tsx`

**Snippets**
- Route: `apps/web/app/(app)/send/snippets/page.tsx`
- Components: `components/shell/PageHeader.tsx`, `components/states/EmptyState.tsx`

**Automation rules and RSS**
- Routes: `apps/web/app/(app)/automations/rules/page.tsx`, `apps/web/app/(app)/automations/rss/page.tsx`
- Components: `components/shell/PageHeader.tsx`, `components/states/EmptyState.tsx`

**Learn**
- Routes: `apps/web/app/(app)/learn/docs/page.tsx`, `apps/web/app/(app)/learn/community/page.tsx`
- Components: `components/shell/PageHeader.tsx`, `components/states/EmptyState.tsx`

**Incentives**
- Route: `apps/web/app/(app)/grow/incentives/page.tsx`
- Components: `components/grow/incentives/IncentiveOverview.tsx`, `components/grow/incentives/IncentivesTable.tsx`, `components/settings/IncentiveEmailDialog.tsx`

---

## 7. Error, Empty, Loading, and Permission States

Shared state presentation follows the same visual pattern:
- Display-sans title using the normal product hierarchy
- Muted explanatory body copy
- Blue primary CTA using the shared `Button` primitive
- Outline secondary action
- Warm-white surface, `10px` border radius, and standard border token
- No raw stack traces, transport errors, or fake-success claims in customer-facing copy
- Report missing or immature enrollment data explicitly. Display the pending cohort separately and offer replay for expired deliveries.
- Block a repair with stale monitor or evidence inputs. Preserve existing attempts in delivery history when a monitor is paused.

**Shared state components**
- `components/states/EmptyState.tsx`
- `components/states/PermissionDenied.tsx`
- `components/states/DashboardLoading.tsx`
- `components/states/DashboardEmpty.tsx`
- `components/states/DashboardError.tsx`
- `components/states/SubscribersLoading.tsx`
- `components/states/SubscribersEmpty.tsx`
- `components/states/SubscribersError.tsx`
- `components/states/LandingPagesFormsLoading.tsx`
- `components/states/LandingPagesFormsEmpty.tsx`
- `components/states/LandingPagesFormsError.tsx`

---

## 8. API Surface (Current)

### 8.1 Conventions

- **Base path:** `/v1`
- **Workspace scoping:** send the session bearer token and `X-Workspace-ID` or `workspace_id` to workspace-scoped endpoints. Rails checks membership.
- **Platform controls:** feature flag updates and experiment updates or lifecycle commands also require the current user ID in the comma-separated `PLATFORM_OPERATOR_USER_IDS` list. Workspace roles have separate permissions.
- **Errors:** endpoints return JSON with either `{ error: ... }` or `{ errors: ... }`.
- **Profile writes:** Creator Profile updates accept only the documented nested profile fields; unknown keys are discarded before persistence.
- **Dynamic filters:** Subscriber reporting and segmentation build allowlisted Arel expressions rather than interpolating request-controlled column names.
- **Media storage:** Local files use UUID-based keys with an optional short alphanumeric extension. Model metadata cannot introduce directory traversal.

### 8.2 Health

- `GET /health`

### 8.3 Auth + sessions

- `POST /v1/sessions`
- `GET /v1/current_user`
- `GET /v1/auth/current`
- `POST /v1/auth/magic_link`
- `POST /v1/auth/magic_link/verify`
- `POST /v1/auth/logout`

### 8.4 Core resources

**Users + workspaces**
- `GET /v1/users`, `POST /v1/users`, `GET /v1/users/:id`
- `GET /v1/workspaces`, `POST /v1/workspaces`, `GET /v1/workspaces/:id`
- `GET /v1/workspaces/:workspace_id/memberships`
- `POST /v1/workspaces/:workspace_id/memberships`
- `PATCH /v1/workspaces/:workspace_id/memberships/:id`
- `DELETE /v1/workspaces/:workspace_id/memberships/:id`

**Dashboard + analytics**
- `GET /v1/dashboard`
- `GET /v1/analytics/broadcasts`
- `GET /v1/analytics/broadcasts/latest`
- `GET /v1/analytics/recommendations`

**Growth intelligence + experiments**
- `GET /v1/growth/command-center`
- `GET /v1/growth/funnel`
- `GET /v1/growth/cohorts`
- `GET /v1/growth/opportunities`
- `GET /v1/growth/readouts`
- `GET /v1/growth/data-quality`
- `POST /v1/growth/retention/reactivate`
- `POST /v1/growth/monetization/preview`
- `POST /v1/growth/monetization/upgrade`
- `GET /v1/metric_contracts`
- `GET /v1/experiments`, `GET /v1/experiments/:key`, `PATCH /v1/experiments/:key`
- `POST /v1/experiments/:key/assignment`, `POST /v1/experiments/:key/exposure`, `POST /v1/experiments/:key/lifecycle`
- `GET /v1/experiments/:key/readout`
- `GET /v1/feature_flags/:key`, `PATCH /v1/feature_flags/:key`

**Kit V4 fixture adapter**
- `GET /v1/kit/account`
- `GET /v1/kit/forms`
- `GET /v1/kit/subscribers`
- `GET /v1/kit/broadcasts`
- `GET /v1/kit/endpoints`
- Credential-free mode is fail-closed: `KIT_API_MODE=fixture`, `ENABLE_LIVE_KIT_API=false`, and no API key.

**Welcome Sequence Health**

- `GET /v1/welcome_sequence_health` reads the monitor, derived report, and a cursor-paginated delivery history in one consistent snapshot. The latest replay outcome and pending attempt are available on every page.
- `POST /v1/welcome_sequence_health` accepts `connect`, `configure`, `sample_signup`, `approve_simulation`, `replay`, `pause`, `resume`, `expire`, and `disconnect` for a workspace owner or admin.
- Configure and signup commands select a supported `form_id` and `sequence_id`. Signup and approval use the current `connection_id`. A repair approval includes `repair_receipt_id`, a UUID `request_id`, and the verified `evidence_digest`. Replay targets `receipt_id` and can reuse a UUID request ID for retry safety.
- The repair can select `repair_fixture_id` of `welcome-recovery` or `welcome-exhausted`. The first is the default. Both runtimes run the approved lookup against a synthetic transport and advance a virtual clock through the adapter’s wait policy. Recovery emits an enrollment for the original signup only after a matching successful response. Exhaustion preserves the enrollment count and leaves the original signup eligible for the recovery scenario.
- Receipts show the HTTP status at each virtual attempt, omit response bodies, and retain the before and after counts across reloads. The 90-second walkthrough is linked from the demo entry and lives in the existing Apps route.
- Commands use synthetic deliveries and the certified PostgreSQL event adapter. See the [integration ADR](docs/adr/0001-credential-free-integration-processing.md) for the receipt and attempt contract.

**Purchase-to-Tag Health**

- `GET` and `POST /v1/purchase_to_tag_health` use the same snapshot, receipt pagination, and connection-scoped command contract. The compatible wire fields `form_id` and `sequence_id` select a checkout product and buyer tag. `report.enrolled_count` counts purchases with a confirmed tag.
- Each workspace has a separate monitor per workflow. Each monitor has its own connection generation and delivery history. The demo scopes its browser state the same way.
- The tag acknowledgement inherits the original order and buyer from the pinned checkout delivery. Coverage joins the checkout and acknowledgement by order within the configured product and tag pair. An order enters the denominator when the full 24-hour window closes. The numerator requires confirmation within that window.
- After review, the shared timed runner resolves the verified `tag-handoff` fixture. It produces the acknowledgement only after a successful, validated response. The original order and resolved acknowledgement are reused on replay. See the [integration ADR](docs/adr/0001-credential-free-integration-processing.md) for event identity and receipt invariants.

**Apps operations**

The **Operations** tab reads both authenticated workflow snapshots with `include_operations=true` and refreshes every five seconds while visible. Demo mode derives the same summaries from workflow-scoped browser state. Rails reads the selected monitor, reports, and attempts under the existing snapshot lock. The summary uses all applicable attempts and receipts, independent of the visible delivery history page.

| Metric | Population and calculation |
| --- | --- |
| Delivery success | Processed attempts divided by processed plus failed attempts in this connection, across monitored pairs. Pending attempts are excluded. |
| p95 queue age | Nearest-rank 95th percentile of recorded queue ages for completed attempts in Rails. The demo has no worker queue. |
| Recovery time | Median elapsed time from first processing of a missed sample to first processing of its successful repair for the selected pair. |
| Human review time | Median elapsed time from opening a review to approving it, calculated from the measured durations stored on approved repair receipts for the selected pair. |

Missing evidence produces an unavailable duration. Signup and checkout sample alerts open after the missed delivery is processed. A matching successful repair clears the alert. An unsuccessful repair can still contribute a timed human approval while leaving the alert open. The summary prefers the latest open alert and otherwise shows the latest cleared alert. Duplicate replay adds a new attempt and preserves the first recovery and approval durations.

#### Subscribers

- `GET /v1/subscribers`
- `POST /v1/subscribers`
- `GET /v1/subscribers/:id`
- `PATCH /v1/subscribers/:id`
- `DELETE /v1/subscribers/:id`
- `GET /v1/subscribers/analytics`
- `GET /v1/subscribers/export`
- `POST /v1/subscribers/import`
- `POST /v1/subscribers/bulk`
- Public captures default to email confirmation. Unsubscribed addresses require fresh confirmation on any capture. Bounced addresses and complaints stay suppressed. Confirmation uses a signed address-bound token, mutates only on POST, and records the time and associated submission for capture-originated requests. Returning subscribers can prove consent for a new capture, receive its sanitized incentive copy, and apply the selected published tags. The associated landing page can render its own thank-you blocks, or confirmation can open another published landing page in the same workspace. A Redis-backed per-capture/IP limit and per-address mail cap cover published forms and landing pages.
- Capture signup, API create, and import share the workspace and normalized-email unique index. After an empty lookup, a concurrent insert recovers inside a savepoint. The subscriber lock serializes submission creation. The two-request PostgreSQL regression verifies one submission, one confirmation email, and one increment per rollup. Unhandled unique conflicts return HTTP 409.
- CSV export streams rows by descending creation time and ID, escapes formula-leading text, and disables caching. The `Escaped cells` column identifies which values receive the protective apostrophe. Import strips it only from explicitly marked cells. Subscriber deletion needs owner or admin access. Each bulk operation accepts up to 500 IDs.
- Unsubscribe and bounce charts use stored transition timestamps. Old rows without those timestamps lack historical chart evidence. Signed opens and approved-link clicks are queued. Accepted observations advance engagement timestamps atomically, including when they arrive out of order. Engagement score distributions use one grouped query. Subscriber analytics groups daily engagement, sales and refunds, and subscriber status summaries in SQL. Distinct audience counts use raw rows so they retain their exact semantics across days and broadcasts.
- `GET /v1/subscribers/:id/email_history`
- `GET /v1/subscribers/:id/purchases`
- `GET /v1/subscribers/:id/segments`
- `GET /v1/subscribers/:id/tags`
- `POST /v1/subscribers/:id/tags`
- `DELETE /v1/subscribers/:id/tags/:tag_id`

**Tags + segments**
- `GET /v1/tags`, `POST /v1/tags`, `PATCH /v1/tags/:id`, `DELETE /v1/tags/:id`
- `GET /v1/segments`, `POST /v1/segments`, `GET /v1/segments/:id`, `PATCH /v1/segments/:id`
- `POST /v1/segments/preview`, `POST /v1/segments/:id/preview`

**Grow content**
- `GET /v1/grow/content`

**Forms**
- `GET /v1/forms`, `POST /v1/forms`
- `GET /v1/forms/:id`, `PATCH /v1/forms/:id`, `DELETE /v1/forms/:id`
- `POST /v1/forms/:id/publish`, `POST /v1/forms/:id/unpublish`
- `GET /v1/forms/:id/reports`
- `POST /v1/forms/:id/submissions`
- `GET /v1/public/subscribers/confirm` previews the signed confirmation. `POST` applies it after explicit consent.
- The frontend public form route is `/forms/:id`.

**Landing pages**
- `GET /v1/landing_pages`, `POST /v1/landing_pages`
- `GET /v1/landing_pages/:id`, `PATCH /v1/landing_pages/:id`, `DELETE /v1/landing_pages/:id`
- `POST /v1/landing_pages/:id/publish`, `POST /v1/landing_pages/:id/unpublish`
- `GET /v1/landing_pages/:id/reports`
- `POST /v1/landing_pages/:id/submissions`
- `GET /v1/public/landing_pages/:reference`
- `GET /v1/public/forms/:id`
- Frontend public route: `/p/:reference`. Publication returns the stable `/p/~<landing page UUID>` link. Public submissions locate the published capture by ID and record at most one opt-in per subscriber and capture in Rails.

**Templates**
- `GET /v1/templates`, `POST /v1/templates`
- `GET /v1/templates/:id`, `PATCH /v1/templates/:id`, `DELETE /v1/templates/:id`

**Broadcasts**
- `GET /v1/broadcasts`, `POST /v1/broadcasts`
- `GET /v1/broadcasts/:id`, `PATCH /v1/broadcasts/:id`, `DELETE /v1/broadcasts/:id`
- `POST /v1/broadcasts/:id/review` accepts an audience and returns preview HTML and a revision. Review, send, and cancellation require a workspace owner or admin.
- `POST /v1/broadcasts/:id/send` requires `Idempotency-Key`, the audience, and `review_revision`. Its optional `scheduled_for` accepts a future ISO 8601 timestamp with a time zone. The response is `202 Accepted` and identifies the send batch.
- Cancel a queued schedule with `PATCH /v1/broadcasts/:id` and `{ "broadcast": { "status": "draft" } }`.

**Sequences**
- `GET /v1/sequences`, `POST /v1/sequences`
- `GET /v1/sequences/:id`, `PATCH /v1/sequences/:id`, `DELETE /v1/sequences/:id`

**Recommendations**
- `GET /v1/recommendations`, `POST /v1/recommendations`
- `PATCH /v1/recommendations/:id`, `DELETE /v1/recommendations/:id`

**Creator profile**
- `GET /v1/creator_profile`
- `PATCH /v1/creator_profile`
- `GET /v1/creator_profile/reports`
- `GET /v1/public/creator_profiles/:handle`
- Frontend public route: `/:handle`

**Events + webhooks**
- `GET /v1/events`, `POST /v1/events`
- `GET /v1/pixel.gif?token=<signed recipient token>` queues an open for a sent recipient. An expiring token supplies attribution from the persisted recipient.
- `GET /v1/broadcast_click?token=<signed link token>` redirects to the original approved link and queues engagement when eligible.
- `GET /v1/unsubscribe` displays a confirmation. `POST /v1/unsubscribe` accepts a signed recipient token and applies the suppression. Provider one-click unsubscribe requires the private HTTPS and DKIM configuration.
- `POST /v1/webhooks/mailpit` and `POST /v1/webhooks/mailhog` accept scoped workspace-admin fixtures in development or test. Persisted engagement metadata excludes the raw provider payload.
- `POST /v1/webhooks/sendgrid` accepts signed bounce and complaint feedback when explicitly enabled. [Private Rails configuration](docs/deployment-runbook.md#private-rails-configuration)

**Media assets**
- `GET /v1/media_assets`, `POST /v1/media_assets`
- `GET /v1/media_assets/:id`, `DELETE /v1/media_assets/:id`
- `GET /v1/media_assets/:id/file`
- `GET /v1/unsplash/search`

**Integrations**
- `GET /v1/integrations`, `DELETE /v1/integrations/:id`
- `POST /v1/integrations/:id/connect`
- `GET /v1/webhook_endpoints`, `POST /v1/webhook_endpoints`
- `PATCH /v1/webhook_endpoints/:id`, `DELETE /v1/webhook_endpoints/:id`

**Notifications**
- `GET /v1/notifications`, `PATCH /v1/notifications/:id`
- `POST /v1/notifications/clear`

**Settings**
- `GET /v1/settings`
- `PATCH /v1/settings`

---

## 9. PostgreSQL Data Model

### 9.1 Data model notes

- Primary keys are UUIDs for core tables.
- Workspace-scoped data is keyed by `workspace_id`.
- Editor documents are stored as JSON in `forms.document`, `landing_pages.document`, and `broadcasts.document`.
- Broadcast batches snapshot approved content, scheduling time, and audience. Recipient rows preserve the address at approval and track delivery, cancellation, consent skips, and uncertainty.
- Both integration-health workflows use the `welcome_sequence_*` tables. A monitor is unique per workspace and workflow. Receipts pin fixture input and link approved repairs to original signups or purchases. Attempt rows preserve dispatch and replay history. Reports derive coverage from `events`.

### 9.2 Tables (from migrations)

The checked-in schema is the generated reference for current columns, indexes, and constraints. CI replays the migrations in a fresh database and compares the resulting schema. [PostgreSQL schema](apps/api/db/schema.rb)

- `api_access_tokens`
- `automation_runs`
- `automations`
- `broadcast_recipients`
- `broadcast_send_batches`
- `broadcasts`
- `daily_rollups`
- `event_projections`
- `events`
- `experiment_assignments`
- `experiment_variants`
- `experiments`
- `feature_flags`
- `form_submissions`
- `forms`
- `growth_readouts`
- `idempotency_keys`
- `integrations`
- `landing_pages`
- `magic_link_tokens`
- `media_assets`
- `notifications`
- `products`
- `purchases`
- `recommendations`
- `segments`
- `sequence_steps`
- `sequences`
- `subscriber_tags`
- `subscribers`
- `tags`
- `template_favorites`
- `templates`
- `users`
- `webhook_endpoints`
- `welcome_sequence_deliveries`
- `welcome_sequence_delivery_attempts`
- `welcome_sequence_monitors`
- `workspace_memberships`
- `workspaces`

---

## 10. Event Store (PostgreSQL + Cassandra)

### 10.1 Adapter selection

`EventStore` uses PostgreSQL by default. Setting `EVENT_STORE=cassandra` on a Rails process selects the optional adapter. Use consistent settings for the API and worker when exercising that mode. Certified experiments, both integration-health reports, and signed broadcast engagement use PostgreSQL. Managed rollup rebuilds require PostgreSQL and take a workspace lock that conflicts with ingestion. Experiment conversion rates use fully observed exposures and track pending exposures separately. [Adapter selector](apps/api/app/services/event_store.rb) · [Rollup rebuild](apps/api/app/services/rollups/rebuilder.rb)

### 10.2 PostgreSQL adapter

`PostgresStore::EventsRepository` writes the validated envelope to `events`. The event UUID is the primary key, and duplicate writes compare the stored fingerprint. `fetch_events` scopes by workspace and day and supports subscriber, content, and event-type filters. [PostgreSQL repository](apps/api/app/services/postgres_store/events_repository.rb)

### 10.3 Cassandra adapter

`CassandraStore::EventsRepository` reserves the fingerprint in `event_envelopes_by_id` using `IF NOT EXISTS`, then writes the envelope to `events_v2_by_day`. Repeating the same envelope can complete an interrupted write. The original `events_by_day` table remains in the initialization CQL for the earlier schema. [Cassandra repository](apps/api/app/services/cassandra_store/events_repository.rb) · [Initialization CQL](docker/cassandra/init.cql)

| Active table | Partition key | Clustering columns |
| --- | --- | --- |
| `event_envelopes_by_id` | `workspace_id` | `event_id` |
| `events_v2_by_day` | `day`, `workspace_id` | `occurred_at` (descending), `event_id` |

---

## 11. Verification Contract

Every implementation phase must remain independently testable in a local environment. The minimum loops are:

| Loop | Command | Proves |
|---|---|---|
| Demo repositories and fakes | `make smoke-demo` | Seeded domain services work without external endpoints |
| Demo browser journey | `make e2e-demo` | Supported desktop/mobile interactions and same-origin network behavior |
| API browser journey | `make e2e-api` | The matching browser journeys work through local Rails and Sidekiq |
| Production compilation | `make build-demo` | Next.js demo builds with production settings |
| Production-server smoke | `make smoke-production-demo` | Built demo boots and serves critical routes locally |
| Independent repair evidence | `mise exec -- ruby scripts/record_kit_repair.rb --verify` | The committed baseline, candidate, patch, and pinned fixture results agree with the recorded evidence |
| Complete repository gate | `make full-check` | Web, API, browser, accessibility, and workflow validation |

### 11.1 Release quality gates

The browser matrix checks desktop and mobile Chromium, keyboard navigation, Axe, and both integration recovery paths. Demo cases fail on off-origin requests, runtime errors, or a missing seeded route. Rails cases verify workspace scoping, concurrent writes, replay safety, schema reproducibility, and the local mail path. [Current release evidence](docs/deployment-runbook.md#local-release-evidence)

### 11.2 Performance budget

Production artifacts must remain within the enforced guardrails:

| Artifact | Limit |
|---|---:|
| Static output | 6,144 KiB |
| Server output | 51,200 KiB |
| JavaScript | 4,000,000 bytes |
| Application routes | 60 |

`make performance` measures the default demo build in `apps/web/.next`. [Budget implementation](scripts/check_performance_budgets.sh)

### 11.3 Security and compatibility gates

- Explicit Creator Profile strong parameters and their request regression test are release requirements.
- Platform controls require an explicit platform operator. Public capture records expose structured settings. Signed tracking and local mail fixtures derive ownership from sent recipients.
- Segment text, JSON location, date, and tag rules are covered against PostgreSQL and must remain free of request-controlled SQL identifiers.
- Media keys are constrained to generated UUIDs and safe extensions. Brakeman permits two documented media path findings by fingerprint. New warnings fail the gate.
- See the [README tech stack](README.md#tech-stack) for the pinned toolchain and dependency sources.

The public-content regression specifically covers:

- `lib/publicContent.test.ts`: published demo records resolve without `fetch`; missing and draft records are rejected.
- `lib/services/growth-content.test.ts`: form and landing-page submissions create local subscribers without `fetch`.
- `e2e/demo.spec.ts`: `/sunday-dispatch`, `/p/sunday-dispatch`, and `/forms/demo-form-activation` render successfully, and the public form completes its fake submission flow.
- The demo browser suite restricts requests to its configured origin so unintended external communication fails the test.

The hosted gate checks the protected preview and promoted public alias against the exact candidate SHA and poster. [Deployment runbook](docs/deployment-runbook.md#local-release-proof)
