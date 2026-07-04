# Kit Creator OS — Product Design and System Architecture

**Target stack:** React 19.2.7 + Next.js 16.2.10 (App Router) + TypeScript 6.0.3 + Tailwind CSS 4.3.2 + Radix/shadcn UI • Ruby 4.0.5 + Rails 8.1.3 API • Sidekiq + Redis • Postgres • Cassandra (events)

| Document field | Current value |
|---|---|
| Canonical product name | **Kit Creator OS** |
| Seeded creator workspace | **The Sunday Dispatch** (`sunday-dispatch`) |
| Repository | `kit-growth` |
| Status | Living implementation specification |
| Runtime modes | Full local API product + credential-free browser demo |
| Deployment target | Vercel for `apps/web` demo mode; Rails infrastructure remains local |
| Last reviewed | 2026-07-04 |



**Local development constraint:** Local runs avoid external SaaS dependencies. API mode uses Mailpit for mail delivery, MinIO for object storage, Imgproxy for images, and fixture-backed Unsplash/Kit integrations. Demo mode needs none of those services: it uses deterministic browser-local repositories and fake providers. No live SaaS credentials or outbound SaaS calls are required.

**Version compatibility policy:** Exact versions and lockfiles define the supported stack. `@types/node` remains on 24.x with the Node 24 runtime; ESLint remains on 9.x because ESLint 10.6.0 is incompatible with the React plugin bundled by the current Next.js lint stack; `image_processing` remains on 1.14.x until its 2.x image-pipeline migration is tested. GitHub Actions stay SHA-pinned and major action upgrades must pass the complete CI/deployment workflow on their Dependabot branches before merge.

## Table of Contents
- [UI Anchors](#1-ui-anchors)
- [UX Design System](#2-ux-design-system-consistency-rules)
- [Architecture and Sequence Tables](#3-architecture-and-sequence-tables)
- [Project and App Codebase Structure](#4-project-and-app-codebase-structure)
- [shadcn/Radix Component Inventory](#5-shadcnradix-component-inventory-exact-filenames)
- [Screen to Route to Component Mapping](#6-screen-to-route-to-component-mapping-exact-filenames)
- [Error, Empty, Loading, and Permission States](#7-error-empty-loading-and-permission-states)
- [API Surface](#8-api-surface-current)
- [Postgres Data Model](#9-postgres-data-model)
- [Event Store (Postgres + Cassandra)](#10-event-store-postgres--cassandra)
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
- Public creator profile, landing page, and form

> **Design position:** Kit Creator OS is a cohesive Kit-inspired product experience, not a pixel-for-pixel replica. It should preserve Kit's creator-first hierarchy, calm density, direct language, and familiar interaction patterns while presenting an honest deterministic demo.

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
Reflecting `globals.css` implementation:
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
- **Selectors and menus:** Use shared Radix `Select` and `DropdownMenu` wrappers; do not introduce native-looking one-off dropdowns into product surfaces.
- **Email formatting:** Broadcast and template editors share `EmailFormattingToolbar`; icon-only controls expose names, pressed states, focus rings, and disabled states consistently.
- **Loading/error/empty:** Each data surface owns a deterministic loading state and a recoverable error or empty state; demo runtime must not expose raw network failures.
- **External effects:** Demo email, webhooks, billing, Kit, media, and public submissions are visibly simulated and remain same-origin.

### 2.6 Product identity and copy

- **Canonical customer-facing name:** Kit Creator OS.
- **Seeded workspace:** The Sunday Dispatch, owned by the simulated creator Alex Morgan.
- **Voice:** Direct, calm, creator-oriented, and explicit about what is simulated.
- **Naming rule:** “Kit Builders” is a legacy repository-era label and should not be introduced into new product UI or documentation. Existing customer-facing occurrences are migration debt.
- **Claims rule:** Never imply that demo records are shared, that fake communications were delivered, or that external Kit credentials are connected.

---

## 3. Architecture and Sequence Tables

### 3.1 High-level system architecture (diagram source)
The maintained Mermaid source lives in `docs/architecture.md`; `system_architecture.png` is the rendered repository artifact. Both reflect the service boundaries defined in `compose.yml`.

**Architecture verification:** the diagram and sequence tables reflect Sidekiq jobs and the event store adapters (Postgres or Cassandra).

### 3.2 Email sending pipeline (sequence table)
| Step | Actor | Action | Notes |
|---:|---|---|---|
| 1 | User | Clicks Send Broadcast | Web UI validates + confirms audience |
| 2 | Web | `POST /v1/broadcasts/:id/send` | Includes `Idempotency-Key` |
| 3 | API | Creates send batch + recipients | Postgres transaction |
| 4 | API | Enqueues Sidekiq jobs | Batch job per send batch |
| 5 | Sidekiq | Renders + sends email | `Broadcasts::RenderService` -> `BroadcastMailer` (SMTP via Mailpit) |
| 6 | Mailpit | Captures delivery | Inspect in Mailpit UI |
| 7 | API | Accepts webhook payloads | `POST /v1/webhooks/mailpit` |
| 8 | Sidekiq | Writes events + rollups | `IngestEventJob` -> EventStore + `daily_rollups` |

### 3.3 Event ingestion pipeline (sequence table)
| Step | Actor | Action | Notes |
|---:|---|---|---|
| 1 | Browser/ESP | `GET /v1/pixel.gif` or `POST /v1/events` | `X-Workspace-ID` scopes the event |
| 2 | API | Validates + normalizes | Adds workspace and content context |
| 3 | API | Enqueues ingest job | Returns 202 immediately |
| 4 | Sidekiq | Writes to event store | Postgres or Cassandra adapter |
| 5 | Sidekiq | Updates rollups | Writes to `daily_rollups` |

### 3.4 Runtime and public-content resolution

The web application supports two explicit modes behind shared `AppServices` contracts:

| Concern | API runtime | Demo runtime |
|---|---|---|
| Environment | `APP_RUNTIME=api`, `NEXT_PUBLIC_APP_RUNTIME=api` | `APP_RUNTIME=demo`, `NEXT_PUBLIC_APP_RUNTIME=demo` |
| Private product data | Rails API and local infrastructure | Versioned IndexedDB state with deterministic in-memory fallback |
| Server-rendered public records | Rails public endpoints | `lib/publicContent.ts` and the deterministic Sunday Dispatch seed |
| Form and landing-page submissions | Rails submission endpoints | Browser-local fake submissions that create local subscribers |
| External providers | Local adapters such as Mailpit/MinIO and fixture Kit data | Deterministic fake mailer, webhook, billing, media, and Kit providers |

Server Components cannot read browser IndexedDB. Public profile, form, and landing-page routes therefore resolve through `lib/publicContent.ts`, which preserves one published-record contract across both runtimes. In demo mode, only published fixtures are returned; unknown handles, unknown IDs, and draft landing pages return 404. Next.js 16 dynamic route parameters are asynchronous and must be awaited before this lookup.

Public submission components depend on `GrowthContentRepository` instead of calling `ApiClient` directly. This keeps the browser demo same-origin and credential-free while leaving the API implementation behind the same interface.

### 3.5 Deployment architecture

Only `apps/web` is deployed to Vercel, always in demo mode. Rails, Sidekiq, Postgres, Redis, Cassandra, Mailpit, MinIO, and Imgproxy remain part of the full local/API product runtime.

| Gate | Preview pull request | Protected production branch |
|---|---|---|
| Workflow | `.github/workflows/deploy-preview.yml` | `.github/workflows/deploy-production.yml` |
| Authorization | `preview` GitHub environment | `production` GitHub environment |
| Required secrets | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `VERCEL_AUTOMATION_BYPASS_SECRET` | Same four secrets |
| Local proof | Web check plus desktop/mobile demo E2E | Same product gate |
| Build | `vercel pull`, `vercel build --target=preview` | `vercel pull`, `vercel build --prod` |
| Release | Prebuilt preview deployment | Staged prebuilt deployment, verification, then promotion |
| Post-deploy proof | Protected route/header smoke, deployed E2E, retained browser report | Same checks before production promotion |

Both workflows run `scripts/require_vercel_credentials.sh` immediately after checkout. Missing deployment authorization must fail before dependency installation; it must never reach Vercel as `--token=""`. Deployment credentials authorize infrastructure only and are never application runtime credentials.

---

## 4. Project and App Codebase Structure

### 4.1 Project/folder structure (monorepo)
```text
.
├─ compose.yml                 # Docker Compose for web, api, sidekiq, postgres, redis, event store
├─ Makefile                    # Common dev tasks (setup, build, test)
├─ README.md                   # Project overview
├─ design.md                   # Design doc
├─ system_architecture.png     # Rendered architecture artifact
├─ apps/
│  ├─ api/                     # Rails API app (JSON, Sidekiq, Redis, Postgres, event store)
│  └─ web/                     # Next.js 16 + React 19 app (App Router, Tailwind, Radix/shadcn)
├─ docker/                     # Local service configs (event store, mocks)
├─ docs/architecture.md        # Maintained Mermaid architecture source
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
- `apps/web/app/(public)/...` - credential-free creator profile and published capture pages (`/[handle]`, `/p/[slug]`, `/forms/[id]`)
- `apps/web/app/api/...` - Next route handlers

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
- Root metadata uses “Kit Creator OS.”
- Product-shell wordmark is “Kit,” with a “Demo” badge only in demo mode.
- The public entry must migrate remaining legacy “Kit Builders” customer-facing copy to the canonical product name.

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
- Postgres tables: `workspaces`, `subscribers`, `broadcasts`, `broadcast_send_batches`, `purchases`, `daily_rollups`
- Event store: `events` (Postgres) or `events_by_day` (Cassandra)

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
- Postgres: `forms`, `landing_pages`, `form_submissions`, `daily_rollups`
- Event store: page_view events aggregated into `daily_rollups`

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
- Card preview opens the available thumbnail; the dedicated `apps/web/app/(app)/grow/templates/[id]/preview/page.tsx` route renders structure and details when linked directly.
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
- Global styles (heading/body fonts, background color/alpha, card color, custom CSS)
- Image, gallery, form, and features panels depending on selected block

**Advanced settings behavior**
- Return visitor behavior: show form, hide form, or replace form with custom content.
- Send subscriber data to the thank-you page when redirecting.
- Analytics IDs and custom header code persist in `settings.advanced`.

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

### 6.15 Broadcast Publish & Share

**Route:** `apps/web/app/(app)/send/broadcasts/[id]/publish/page.tsx`

**Components:**
- `components/broadcasts/publish/AudienceBuilder.tsx`
- `components/broadcasts/publish/SchedulePicker.tsx`

**Backend wiring:**
- `POST /v1/broadcasts/:id/send` supports `Idempotency-Key`.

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
- `components/profile/ProfileViewTracker.tsx`

**Public capture routes:**
- `apps/web/app/(public)/p/[slug]/page.tsx` -> `/p/sunday-dispatch`
- `apps/web/app/(public)/forms/[id]/page.tsx` -> `/forms/demo-form-activation`
- `components/editor/LandingPagePreview.tsx` renders and submits a published landing page.
- `components/forms/PublicForm.tsx` renders and submits a published form with programmatically associated labels.

**Runtime behavior:**
- `lib/publicContent.ts` resolves creator profiles, published landing pages, and published forms.
- API mode delegates reads to the Rails public endpoints below.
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
- `GET /v1/public/landing_pages/:slug`
- `GET /v1/public/forms/:id`

In demo mode these frontend routes use `lib/publicContent.ts`; the Rails endpoints are not called.

### 6.25 Apps & Integrations

**Route:** `apps/web/app/(app)/settings/integrations/page.tsx`

**Components:**
- `components/integrations/IntegrationsGrid.tsx`
- `components/integrations/IntegrationCard.tsx`
- `components/integrations/ConnectIntegrationDialog.tsx`
- `components/integrations/WebhookEndpointsTable.tsx`

**Backend wiring:**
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

**Automations (rules + RSS + integrations)**
- Routes: `apps/web/app/(app)/automations/rules/page.tsx`, `apps/web/app/(app)/automations/rss/page.tsx`, `apps/web/app/(app)/automations/integrations/page.tsx`
- Rules/RSS components: `components/shell/PageHeader.tsx`, `components/states/EmptyState.tsx`
- Integrations renders the interactive, fixture-backed `components/integrations/KitFixtureExplorer.tsx`; it must not require Kit credentials or make outbound Kit requests.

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
- **Workspace scoping:** pass `X-Workspace-ID` (preferred) or `workspace_id` for workspace-scoped endpoints.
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

**Subscribers**
- `GET /v1/subscribers`
- `POST /v1/subscribers`
- `GET /v1/subscribers/:id`
- `PATCH /v1/subscribers/:id`
- `DELETE /v1/subscribers/:id`
- `GET /v1/subscribers/analytics`
- `GET /v1/subscribers/export`
- `POST /v1/subscribers/import`
- `POST /v1/subscribers/bulk`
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
- Frontend public route: `/forms/:id`

**Landing pages**
- `GET /v1/landing_pages`, `POST /v1/landing_pages`
- `GET /v1/landing_pages/:id`, `PATCH /v1/landing_pages/:id`, `DELETE /v1/landing_pages/:id`
- `POST /v1/landing_pages/:id/publish`, `POST /v1/landing_pages/:id/unpublish`
- `GET /v1/landing_pages/:id/reports`
- `POST /v1/landing_pages/:id/submissions`
- `GET /v1/public/landing_pages/:slug`
- `GET /v1/public/forms/:id`
- Frontend public route: `/p/:slug`

**Templates**
- `GET /v1/templates`, `POST /v1/templates`
- `GET /v1/templates/:id`, `PATCH /v1/templates/:id`, `DELETE /v1/templates/:id`

**Broadcasts**
- `GET /v1/broadcasts`, `POST /v1/broadcasts`
- `GET /v1/broadcasts/:id`, `PATCH /v1/broadcasts/:id`, `DELETE /v1/broadcasts/:id`
- `POST /v1/broadcasts/:id/send` (supports `Idempotency-Key`)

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
- `GET /v1/pixel.gif`
- `POST /v1/webhooks/mailpit`
- `POST /v1/webhooks/mailhog`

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

## 9. Postgres Data Model

### 9.1 Data model notes
- Primary keys are UUIDs for core tables.
- Workspace-scoped data is keyed by `workspace_id`.
- Editor documents are stored as JSON in `forms.document`, `landing_pages.document`, and `broadcasts.document`.

### 9.2 Tables (from migrations)
- `automation_runs`
- `automations`
- `broadcast_recipients`
- `broadcast_send_batches`
- `broadcasts`
- `daily_rollups`
- `events`
- `form_submissions`
- `forms`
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
- `workspace_memberships`
- `workspaces`

---

## 10. Event Store (Postgres + Cassandra)

### 10.1 Adapter selection
`EventStore` routes writes to Cassandra when `EVENT_STORE=cassandra`, otherwise it uses Postgres.

### 10.2 Postgres adapter
`PostgresStore::EventsRepository` writes to the `events` table and exposes `write_event` + `fetch_events`.

### 10.3 Cassandra adapter
`CassandraStore::EventsRepository` writes to the `events_by_day` table defined in `docker/cassandra/init.cql`.

```sql
CREATE TABLE IF NOT EXISTS app.events_by_day (
  day date,
  user_id uuid, -- workspace id
  ts timestamp,
  event_id uuid,
  event_type text,
  payload text,
  PRIMARY KEY ((day, user_id), ts, event_id)
) WITH CLUSTERING ORDER BY (ts DESC);
```

---

## 11. Verification Contract

Every implementation phase must remain independently testable in a local environment. The minimum loops are:

| Loop | Command | Proves |
|---|---|---|
| Demo repositories and fakes | `make smoke-demo` | Seeded domain services work without external endpoints |
| Demo browser journey | `make e2e-demo` | Supported desktop/mobile interactions and same-origin network behavior |
| Production compilation | `make build-demo` | Next.js demo builds with production settings |
| Production-server smoke | `make smoke-production-demo` | Built demo boots and serves critical routes locally |
| Complete repository gate | `make full-check` | Web, API, browser, accessibility, and workflow validation |

### 11.1 Release quality gates

The release suite must satisfy every gate below:

| Area | Required result |
|---|---:|
| Web lint and TypeScript | Passed with zero errors |
| Web unit tests | 46 tests across 21 files passed |
| Browser regression matrix | 128 desktop/mobile tests passed |
| Route and mutation coverage | 48 seeded routes plus one mutation workflow per viewport |
| Accessibility automation | Entry, Command Center, subscribers, subscriber profile, integrations, templates, and form settings have no serious/critical Axe findings |
| Rails API | 131 examples passed against local Postgres, Redis, and Cassandra |
| Ruby style | 232 files passed RuboCop |
| Dependency security | npm audit and bundle-audit report zero known vulnerabilities |
| Static security | No medium/high-confidence Brakeman findings; only the documented constrained `send_file` warning |
| Production compilation | 58 routes compiled successfully |
| Workflow validation | GitHub Actions YAML and Vercel credential guards passed |

The browser matrix verifies same-origin behavior. A test fails if demo mode attempts an external request, emits a page/runtime error, renders a 404 for a supported seeded route, or regresses a covered mutation workflow.

### 11.2 Performance budget

Production artifacts must remain within the enforced guardrails:

| Artifact | Measured | Guardrail |
|---|---:|---:|
| Static output | 4,640 KiB | 6,144 KiB |
| Server output | 34,432 KiB | 51,200 KiB |
| JavaScript | 3,184,468 bytes | 4,000,000 bytes |
| Application routes | 58 | 60 |

Native Web Crypto and shared editor controls removed 434,605 bytes from the previous JavaScript bundle, a **12.0% reduction**. Because the route count is 58/60, future capabilities should extend an existing route where that keeps the information architecture clear; otherwise the route guardrail must be deliberately reviewed rather than silently exceeded. `scripts/check_performance_budgets.sh` supports `NEXT_DIST_DIR` so isolated validation builds do not collide with a running local development server.

### 11.3 Security and compatibility gates

- Explicit Creator Profile strong parameters and their request regression test are release requirements.
- Segment text, JSON location, date, and tag rules are covered against Postgres and must remain free of request-controlled SQL identifiers.
- Media keys are constrained to generated UUIDs and safe extensions. The remaining weak Brakeman `send_file` data-flow warning is documented and not hidden with a scanner suppression.
- ESLint 10.6.0 is deferred because it fails in the React plugin supplied by the current Next.js lint configuration. ESLint 9.39.4 is the tested version.
- Node 26 types are deferred while the runtime remains Node 24.18.0. `@types/node` 24.13.2 is the matching tested version.
- `image_processing` 2.0.2 is deferred pending a dedicated major-version image-pipeline migration; 1.14.0 remains the tested version.
- GitHub Actions remain SHA-pinned. Major action upgrades require a green Dependabot branch through CI and workflow validation.

The public-content regression specifically covers:

- `lib/publicContent.test.ts`: published demo records resolve without `fetch`; missing and draft records are rejected.
- `lib/services/growth-content.test.ts`: form and landing-page submissions create local subscribers without `fetch`.
- `e2e/demo.spec.ts`: `/sunday-dispatch`, `/p/sunday-dispatch`, and `/forms/demo-form-activation` render successfully, and the public form completes its fake submission flow.
- The demo browser suite restricts requests to its configured origin so unintended external communication fails the test.

For a deployed preview, run `make smoke-public URL=https://deployment.example` followed by the demo E2E suite with `E2E_BASE_URL` set to that deployment. Deployment remains a later release gate; all behavior above must first pass locally.
