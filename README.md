# Kit Creator OS

<div align="center">
  <br />
  <div>
    <img src="https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Ruby_on_Rails-CC0000?style=for-the-badge&logo=rubyonrails&logoColor=white" alt="Rails" />
    <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
    <img src="https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Redis" />
    <img src="https://img.shields.io/badge/Cassandra-1287B1?style=for-the-badge&logo=apachecassandra&logoColor=white" alt="Cassandra" />
    <img src="https://img.shields.io/badge/Sidekiq-B10000?style=for-the-badge&logo=rubygems&logoColor=white" alt="Sidekiq" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  </div>
  <h3 align="center">Local-first creator growth operating system</h3>
  <div align="center">
    Full Docker-backed product runtime plus a deterministic, credential-free public demo.
  </div>
  <br />
  <div align="center">
    <video src="https://github.com/user-attachments/assets/656fe1d6-51b3-4175-ba0a-fda3925b7b64" controls width="800">
      Your browser does not support the video tag.
    </video>
  </div>
  <br />
</div>

Design documentation: [design.md](design.md)

## Table of Contents
- [Introduction](#introduction)
- [Tech Stack](#tech-stack)
- [Features](#features)
- [Quick Start](#quick-start)
- [Credential-free demo runtime](#credential-free-demo-runtime)
- [Demo automation](#demo-automation)
- [Validation](#validation)
- [Services](#services)
- [Rails API Endpoints](#rails-api-endpoints)

---

## Introduction

Kit Creator OS is a local-first creator growth product. It connects onboarding, publishing, audience growth, experiments, and decision-ready analytics through two explicit runtime modes: a complete Docker-backed Rails environment and a deterministic, credential-free Next.js demo.

## Tech Stack

- **Next.js 16.2.10 (App Router) + React 19.2.7** (`apps/web`)
- **TypeScript 6.0.3 + Tailwind CSS 4.3.2**
- **Node.js 24.18.0 + npm 11** (pinned by `.tool-versions` and `package.json`)
- **Ruby 4.0.5 + Rails 8.1.3 + Sidekiq** (`apps/api`)
- **PostgreSQL** as the relational database
- **Cassandra** for high-volume / time-series style event data
- **Redis** for Sidekiq queues
- **Docker Compose** to run everything locally with one command

## Features

- Signup + onboarding flow with guided steps
- Landing pages and forms with editor + publish
- Broadcast editor with send flow and delivery via Mailpit
- Sequences and basic automation triggers
- Subscribers, tags, segments, and recommendations
- Dashboard analytics with rollups and reports
- Credential-free public creator profile, landing page, and form routes
- Browser-local fake submissions and service providers for external integrations

## Quick Start

### 0) Prerequisites

- [`mise`](https://mise.jdx.dev/) for the pinned Node.js and Ruby toolchains
- Docker Desktop (or Docker Engine) with Docker Compose v2 for the full API runtime

Check the local toolchain:

```bash
make doctor
```

### 1) Install deterministic dependencies

```bash
make bootstrap
```

`make bootstrap` installs the pinned toolchains and lockfile dependencies. It also creates `.env` from the credential-free defaults when the file does not exist. Review `.env` before starting the full stack if you need different local ports or service settings.

### 2) Boot the full API stack

```bash
make up-d
```

### 3) Open the apps

- Next.js web (SSR): http://localhost:3000
- Rails API: http://localhost:3001/health

---

## Credential-free demo runtime

The demo runtime runs the product without Rails, PostgreSQL, Redis, Cassandra, email credentials, OAuth credentials, payment credentials, or live Kit API access.

```bash
cd apps/web
APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo mise exec -- npm run dev -- -p 3100
```

Open these seeded surfaces:

| Surface | URL |
|---|---|
| Public entry | http://127.0.0.1:3100 |
| Seeded dashboard | http://127.0.0.1:3100/dashboard |
| Creator profile | http://127.0.0.1:3100/sunday-dispatch |
| Published landing page | http://127.0.0.1:3100/p/sunday-dispatch |
| Published form | http://127.0.0.1:3100/forms/demo-form-activation |

`APP_RUNTIME=demo` and `NEXT_PUBLIC_APP_RUNTIME=demo` must be set together. Server-rendered public routes resolve published records from the deterministic Sunday Dispatch seed. Interactive demo mutations use versioned browser-local repositories with an in-memory fallback when IndexedDB is unavailable. Public form and landing-page submissions create fake local subscribers and do not call external endpoints.

Unknown creator handles, unknown forms, and unpublished landing pages intentionally return 404.

The corresponding API-backed frontend route contract is:

- `/:handle` for a public creator profile
- `/p/:slug` for a published landing page
- `/forms/:id` for a published form

---

## Demo automation

Run a one-shot script after the API is up. It creates a user, workspace, landing page, form, subscribers, tags/segments, settings, integrations, webhooks, sequence, template, recommendation, media asset, event, and a broadcast send. The script seeds landing page/form block content, pulls Unsplash fixture images, validates key analytics endpoints, and then logs out to verify session invalidation.

```bash
bash scripts/demo_flow.sh
```

Outputs a summary with created IDs, the login email/password, and a Mailpit URL for delivery inspection.

Override values (email/password/workspace) as required:

```bash
USER_EMAIL="demo+you@kit.local" \
USER_PASSWORD="demo1234" \
USER_NAME="Demo User" \
WORKSPACE_NAME="Kit Demo" \
WORKSPACE_HANDLE="kit-demo" \
./scripts/demo_flow.sh
```

---

## Validation

Run the credential-free service, browser, production-build, and smoke loops locally:

```bash
make smoke-demo
make e2e-demo
make build-demo
make smoke-production-demo
```

The demo Playwright suite verifies the creator profile, published landing page, and published form at the frontend routes above. Its same-origin network assertion fails if the browser attempts an external request. Unit coverage for the public resolver and fake submissions lives in `apps/web/lib/publicContent.test.ts` and `apps/web/lib/services/growth-content.test.ts`.

Run the complete repository checks before release:

```bash
make full-check
```

### Release quality gates

Every release must pass the demo and full API quality gates:

| Gate | Required result |
|---|---:|
| Web lint and TypeScript | Passed with zero errors |
| Web unit tests | 46 tests across 21 files passed |
| Desktop/mobile browser matrix | 128 tests passed |
| Browser route coverage | 48 seeded routes plus one mutation workflow per viewport |
| Rails API suite | 131 examples passed |
| Ruby style gate | 232 files passed RuboCop |
| JavaScript dependency audit | 0 known vulnerabilities |
| Ruby dependency audit | 0 known vulnerabilities |
| Production build | 58 application routes compiled |
| GitHub Actions validation | Workflow YAML and Vercel credential guards passed |

The browser matrix includes the public entry, simulated authentication, seeded dashboard, Growth Command Center, subscribers and subscriber profiles, creator profile editing, forms, landing pages, templates, broadcasts, sequences, recommendations, integrations, settings, public publishing routes, fake submissions, local mutations, and serious/critical Axe checks. Requests are restricted to the configured origin so an unintended external call fails the suite.

### Security controls

- Creator Profile updates use an explicit nested strong-parameter allowlist; unknown top-level and nested keys are discarded.
- Subscriber segment and reporting queries use allowlisted Arel expressions instead of interpolated column names.
- Media files accept only UUID-based storage keys with a short alphanumeric extension, preventing path traversal through stored metadata.
- Demo integrations, mail, webhooks, billing, Kit data, media, and public submissions remain deterministic fakes and do not need external credentials.
- Brakeman must report no medium- or high-confidence findings. The one documented weak-confidence `send_file` data-flow warning is constrained by the UUID storage-key validation above and is intentionally not suppressed.

### Performance budgets

Production artifacts must remain within these budgets:

| Budget | Measured | Limit |
|---|---:|---:|
| Static assets | 4,640 KiB | 6,144 KiB |
| Server artifacts | 34,432 KiB | 51,200 KiB |
| JavaScript | 3,184,468 bytes | 4,000,000 bytes |
| Routes | 58 | 60 |

The native Web Crypto migration and shared editor controls removed 434,605 bytes from the previous JavaScript bundle, a **12.0% reduction**. The route count is intentionally close to its 60-route guardrail; new product surfaces should prefer extending existing routes or explicitly revisiting that budget.

### Dependency compatibility decisions

Dependencies remain exact and lockfile-driven. Registry checks found only these deferred major upgrades:

- Keep `@types/node` at `24.13.2` while the runtime is Node.js `24.18.0`; version 26 types should move only with a Node 26 runtime decision.
- Keep ESLint at `9.39.4`. An isolated ESLint `10.6.0` probe fails inside the React plugin bundled by `eslint-config-next`, so the major Dependabot update is not currently safe.
- Keep `image_processing` at `1.14.0`; `2.0.2` is a major upgrade that needs an explicit image-pipeline migration and regression pass.
- GitHub Actions remain SHA-pinned. Major `checkout` and `setup-node` updates should be merged only after their Dependabot branches pass the complete CI and deployment-workflow validation.

These are compatibility pins, not unattended upgrade debt. Next.js `16.2.10`, React `19.2.7`, TypeScript `6.0.3`, Ruby `4.0.5`, and Rails `8.1.3` remain the validated application baseline.

No deployment, push, or production mutation is part of the local validation commands above.

---

## Services

| Service | What | Port |
|---|---|---|
| `web` | Next.js 16 + React 19 | 3000 |
| `api` | Rails API | 3001 |
| `sidekiq` | Sidekiq worker process | (no HTTP) |
| `postgres` | PostgreSQL | 5432 |
| `cassandra` | Cassandra | 9042 |
| `redis` | Redis | 6379 |

---

## Rails API Endpoints

### Health
```bash
curl http://localhost:3001/health
```

### Create a user
```bash
curl -X POST http://localhost:3001/v1/users \
  -H "Content-Type: application/json" \
  -d '{"email":"dev@example.com","name":"Dev","password":"dev1234"}'
```

### Login (session)
```bash
curl -X POST http://localhost:3001/v1/sessions \
  -H "Content-Type: application/json" \
  -d '{"email":"dev@example.com","password":"dev1234"}'
```

### Create a workspace (requires X-User-ID)
```bash
curl -X POST http://localhost:3001/v1/workspaces \
  -H "Content-Type: application/json" \
  -H "X-User-ID: REPLACE_WITH_USER_UUID" \
  -d '{"name":"Kit Demo","handle":"kit-demo"}'
```

### Create a landing page (requires X-Workspace-ID)
```bash
curl -X POST http://localhost:3001/v1/landing_pages \
  -H "Content-Type: application/json" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID" \
  -d '{"name":"Launch page","status":"draft","document":{"type":"doc","content":[]}}'
```

### Create a form (requires X-Workspace-ID)
```bash
curl -X POST http://localhost:3001/v1/forms \
  -H "Content-Type: application/json" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID" \
  -d '{"name":"Newsletter form","display_mode":"inline","status":"draft","document":{"type":"doc","content":[]}}'
```

### Create a broadcast + send (requires X-Workspace-ID)
```bash
curl -X POST http://localhost:3001/v1/broadcasts \
  -H "Content-Type: application/json" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID" \
  -d '{"name":"Weekly update","subject":"Hello","document":{"type":"doc","content":[]}}'
```

```bash
curl -X POST http://localhost:3001/v1/broadcasts/REPLACE_WITH_BROADCAST_ID/send \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID"
```

Send with an audience (segment/tag):
```bash
curl -X POST http://localhost:3001/v1/broadcasts/REPLACE_WITH_BROADCAST_ID/send \
  -H "Content-Type: application/json" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID" \
  -d '{"audience":{"type":"segment","id":"SEGMENT_UUID"}}'
```

### Create a sequence (requires X-Workspace-ID)
```bash
curl -X POST http://localhost:3001/v1/sequences \
  -H "Content-Type: application/json" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID" \
  -d '{"name":"Welcome series","status":"draft","steps":[{"position":1,"subject":"Welcome","document":{"type":"doc","content":[]}}]}'
```

### Tags & segments
```bash
curl -X POST http://localhost:3001/v1/tags \
  -H "Content-Type: application/json" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID" \
  -d '{"name":"VIP"}'
```

```bash
curl -X POST http://localhost:3001/v1/segments \
  -H "Content-Type: application/json" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID" \
  -d '{"name":"VIP segment","rules":{"op":"and","children":[{"field":"tag","op":"in","value":["TAG_UUID"]}]}}'
```

### Settings
```bash
curl -X PATCH http://localhost:3001/v1/settings \
  -H "Content-Type: application/json" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID" \
  -d '{"settings":{"domain":{"customDomain":"demo.kit.local","verified":true},"seo":{"title":"Kit Demo","description":"Weekly updates."},"analytics":{"googleAnalyticsId":"G-DEMO123","facebookPixelId":"1234567890"}}}'
```

### Integrations & webhooks
```bash
curl -X POST http://localhost:3001/v1/integrations/stripe/connect \
  -H "Content-Type: application/json" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID" \
  -d '{"integration":{"credentials":{"api_key":"demo_key"}}}'
```

```bash
curl -X POST http://localhost:3001/v1/webhook_endpoints \
  -H "Content-Type: application/json" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID" \
  -d '{"webhook_endpoint":{"url":"https://example.com/webhooks/kit","events":["subscriber.created","purchase.created"],"status":"active"}}'
```

### Unsplash fixture search 
```bash
curl "http://localhost:3001/v1/unsplash/search?query=workspace&per_page=6" \
  -H "X-Workspace-ID: REPLACE_WITH_WORKSPACE_UUID"
```

### Public API records
```bash
curl http://localhost:3001/v1/public/landing_pages/REPLACE_WITH_SLUG
curl http://localhost:3001/v1/public/forms/REPLACE_WITH_FORM_ID
curl http://localhost:3001/v1/public/creator_profiles/REPLACE_WITH_HANDLE
```

These Rails JSON endpoints back the frontend public routes in API mode. In demo mode, `apps/web/lib/publicContent.ts` resolves the same published-record contract from deterministic fixtures, so no Rails request is made.

### List users
```bash
curl http://localhost:3001/v1/users
```

### Ingest an event (queued to Sidekiq -> Cassandra)
```bash
curl -X POST http://localhost:3001/v1/events \
  -H "Content-Type: application/json" \
  -d '{
    "user_id":"REPLACE_WITH_USER_UUID",
    "event_type":"page_view",
    "payload":{"path":"/","ua":"curl"}
  }'
```

### Query events (Cassandra)
```bash
curl "http://localhost:3001/v1/events?day=2025-01-01&user_id=REPLACE_WITH_USER_UUID&limit=25"
```

---

## Handy Make Targets

```bash
make up        # docker compose up --build
make down      # docker compose down
make logs      # tail logs
make api-shell # shell into Rails container
make web-shell # shell into Next.js container
make psql      # open psql shell
make cqlsh     # open cqlsh shell
```

---

## Repo Layout

```text
.
├── apps
│   ├── api        # Rails API + Sidekiq + Cassandra + Postgres
│   └── web        # Next.js 16 App Router + React 19
├── docker
│   └── cassandra  # init scripts + schema
├── compose.yml    # local development stack
└── .env.example
```

---

## Notes 

- **Cassandra data modeling**: the provided schema uses a day-bucketed partition key for time-series style querying.
- **API versioning**: endpoints are namespaced under `/v1`.
- **CORS**: Rails is configured to allow `http://localhost:3000` (customizable via `CORS_ORIGINS` env var).
- **Public demo resolution**: only published seeded records are exposed; missing and draft records retain normal 404 semantics.
- **External communication**: the demo runtime uses deterministic fakes and same-origin browser checks instead of live credentials.
