<h1 align="center">Kit Growth</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js_16.5.0-000000?style=for-the-badge&amp;logo=nextdotjs&amp;logoColor=white" alt="Next.js 16.5.0" />
  <img src="https://img.shields.io/badge/React_19.3.1-61DAFB?style=for-the-badge&amp;logo=react&amp;logoColor=black" alt="React 19.3.1" />
  <img src="https://img.shields.io/badge/TypeScript_6.0.3-3178C6?style=for-the-badge&amp;logo=typescript&amp;logoColor=white" alt="TypeScript 6.0.3" />
  <img src="https://img.shields.io/badge/Tailwind_CSS_4.3.5-087EA4?style=for-the-badge&amp;logo=tailwindcss&amp;logoColor=white" alt="Tailwind CSS 4.3.5" />
  <img src="https://img.shields.io/badge/Rails_8.1.4.1-CC0000?style=for-the-badge&amp;logo=rubyonrails&amp;logoColor=white" alt="Rails 8.1.4.1" />
  <img src="https://img.shields.io/badge/PostgreSQL_18.7-4169E1?style=for-the-badge&amp;logo=postgresql&amp;logoColor=white" alt="PostgreSQL 18.7" />
  <img src="https://img.shields.io/badge/Redis_8.12.0-DC382D?style=for-the-badge&amp;logo=redis&amp;logoColor=white" alt="Redis 8.12.0" />
  <img src="https://img.shields.io/badge/Cassandra_4.1.12-1287B1?style=for-the-badge&amp;logo=apachecassandra&amp;logoColor=white" alt="Cassandra 4.1.12" />
  <img src="https://img.shields.io/badge/Sidekiq_8.1.8-B10000?style=for-the-badge&amp;logo=rubygems&amp;logoColor=white" alt="Sidekiq 8.1.8" />
</p>

<p align="center"><strong>Creator growth and integration reliability</strong><br />
Two runtimes for the same product. A full Docker-backed Rails stack and a credential-free browser demo.</p>

[90-second reviewer walkthrough](#90-second-reviewer-walkthrough) · [Product design](design.md) · [Release evidence](docs/deployment-runbook.md#local-release-evidence)

## Table of contents

- [Introduction](#introduction)
- [90-second reviewer walkthrough](#90-second-reviewer-walkthrough)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Local services](#local-services)
- [Credential-free demo runtime](#credential-free-demo-runtime)
- [Seed the full API runtime](#seed-the-full-api-runtime)
- [Verification](#verification)
- [Architecture and code](#architecture-and-code)

## Introduction

Kit Growth is an independent prototype that connects onboarding, publishing, audience growth, and experimentation with integration health. Start with a signup that never reaches its welcome sequence, inspect the repair evidence, and approve a replay that restores the missing enrollment.

| Runtime | What you can review |
| --- | --- |
| **Browser demo** | The Sunday Dispatch workspace, synthetic signup and purchase workflows, and browser-local state. Runs as a standalone Next.js app. [Start locally](#credential-free-demo-runtime) · [Public Vercel release](https://kit-growth.vercel.app/) |
| **Local Rails API** | The same product workflows backed by Rails, PostgreSQL, Redis, and Sidekiq. Mail goes to local Mailpit. [Quick start](#quick-start) |

Use the release record to identify which candidate is deployed publicly. The walkthroughs use synthetic Kit responses. The browser demo also simulates email, billing, and webhooks. [Deployment runbook](docs/deployment-runbook.md)

## 90-second reviewer walkthrough

https://github.com/user-attachments/assets/a2762ecf-e735-4a4a-a104-d76b6864518f

The captioned demo shows both Apps workflows, human approval and replay, and the Operations alerts clearing.

Start the [local demo](#credential-free-demo-runtime) and choose **Start the 90-second walkthrough** on the entry page. In API mode, sign in as a workspace owner or admin and open **Automate → Apps → Welcome Sequence Health**.

1. Select **Connect sample account**, choose **Sunday Dispatch Signup** and **New reader welcome**, then select **Start monitoring**. One of two eligible opt-ins enrolled within 24 hours.
2. Select **Simulate test signup**. The missed enrollment takes the report to one of three. Pending opt-ins appear separately from the eligible cohort.
3. Select **Review repair for this signup**. Read the patch summary and open **View source diff** or **Independent evaluation evidence** for details. Select **Approve and replay delivery** with **Recovery after rate limit** selected. The fixture returns HTTP 200 at 60 simulated seconds. The original signup gains its enrollment and the report moves to two of three.
4. From **Review approved**, select **View replay result** when processing completes. **Delivery history** retains the attempt trace, evidence digest, and before and after counts. Replaying the repaired delivery skips two duplicate events and preserves the report.

Choose **Persistent rate limit** to inspect the failure path. The fixture returns HTTP 429 at 0, 60, and 180 simulated seconds. The report stays at one of three, and the same signup remains available for successful recovery. [Repair walkthrough and independent verifier](docs/kit-rate-limit-maintenance.md)

API mode runs the Ruby adapter through Sidekiq. The demo exercises the same fixture contract in TypeScript. The **18.2-second** recorded repair time comes from the observed Ruby 4.0.10 rehearsal. The HTTP retry clock and the visitor’s review duration are measured separately. [Integration ADR](docs/adr/0001-credential-free-integration-processing.md)

### Purchase-to-Tag Health walkthrough

Open **Automate → Apps → Purchase-to-Tag Health**. In API mode, sign in as a workspace owner or admin.

1. Select **Connect sample checkout**, choose **Sunday Dispatch Course** and **Course buyer**, then select **Start monitoring**. One of two eligible sample orders has a confirmed buyer tag.
2. Select **Simulate test purchase**. The missing tag takes coverage to one of three.
3. Select **Review repair for this purchase** and **Approve and replay delivery**. The `tag-handoff` fixture returns HTTP 429 at 0 and 60 simulated seconds, followed by HTTP 200 at 180 seconds. Coverage moves to two of three.
4. Reload and replay the repaired delivery from **Delivery history**. Two duplicate events are skipped, and coverage stays at two of three.

Coverage counts each distinct sample order after a full 24-hour observation window. A second order by the same buyer counts separately. [Purchase coverage contract](apps/api/config/metric_contracts/integrations.purchase_tagged_24h.yml)

### Apps operations dashboard

Open **Automate → Apps → Operations** to compare both workflows. A missed sample opens an alert. The first successful repair clears it. Replay preserves the original recovery and review timing.

| Metric | Definition |
|---|---|
| Delivery success | Processed attempts divided by all completed attempts on the current connection. A processed delivery can still expose a missing handoff. |
| p95 queue age | Measured from Rails and Sidekiq attempts. The demo displays **No worker queue**. |
| Recovery time | Median wall time from the first processed miss to the first successful repair for the selected monitor. |
| Human review time | Median time from opening the review to approving it, using approvals with recorded timing. |

## Features

- **Creator onboarding and publishing.** Guided setup, creator profiles, and editors for forms and landing pages. Seeded templates have content-based previews, and published captures support test signups.
- **Subscriber management.** Search and filter contacts, assign tags, build segments, and manage subscribers with CSV import and export. The workspace also includes recommendations and sequence tools.
- **Broadcast workflow.** Draft and preview an email, review the eligible audience, approve a send, or schedule and cancel it. Rails delivers through local Mailpit and supports signed unsubscribe and engagement links. The demo simulates delivery in the browser.
- **Growth and experimentation.** The Growth Command Center connects creator milestones to next actions. Activation reports use recorded exposures and full observation windows. Scenario metrics in the demo are labelled as illustrative.
- **Welcome Sequence Health.** Measure which eligible signup-form opt-ins enter the selected welcome sequence within 24 hours. See pending opt-ins, time to enroll, and report freshness.
- **Purchase-to-Tag Health.** Check whether eligible sample orders receive the selected buyer tag. Both workflows use the same fixture and review system, with independent monitors and delivery histories.
- **Repair review and operations.** Inspect the recorded patch and evals, approve or decline replay, and verify that repeated delivery skips duplicate events. Apps Operations shows processing success, queue age, recovery time, and human review time.
- **Integration fixtures.** The sample app catalog demonstrates simulated connections and lets you inspect Kit-shaped account, form, subscriber, and broadcast data.
- **Consent and incentives.** Rails sends sanitized creator-written incentive emails, records opt-in confirmation, and applies selected tags after verification. Public demo captures use browser-local state.

## Tech stack

| Layer | Pinned stack and role |
| --- | --- |
| Browser and editor | Next.js **16.5.0** App Router, React **19.3.1**, TypeScript **6.0.3**, Tailwind CSS **4.3.5**, and Tiptap **3.35.1**. Uses Node.js **24.23.0** and npm **11.x**. [Web manifest](apps/web/package.json) · [Tool versions](.tool-versions) |
| API and jobs | Ruby **4.0.10**, Rails **8.1.4.1**, and Sidekiq **8.1.8**. [Ruby lockfile](apps/api/Gemfile.lock) |
| Data | PostgreSQL **18.7** is the relational database and default event store. Redis **8.12.0** backs Sidekiq. Cassandra **4.1.12** is an optional event-store adapter with parity tests. [Docker Compose](compose.yml) |
| Local delivery and deployment | Mailpit **1.34.1** captures local email. Docker Compose runs the local stack. GitHub Actions verifies releases, and Vercel hosts the standalone Next.js demo. [Docker Compose](compose.yml) · [Deployment runbook](docs/deployment-runbook.md) |

## Screenshots

### Sunday Dispatch workspace

This original 960 × 720 capture is the **Workspace preview** shown in signup and onboarding.

![The Sunday Dispatch dashboard with guided creator milestones and sample workspace metrics](apps/web/public/onboarding/video-preview.png)

### Apps Operations

Both sample handoff alerts show **Cleared** after their respective replays. The timings are from this automated browser walkthrough. Fixtures run locally, so queue age displays **No worker queue**.

![Apps Operations after Welcome Sequence Health and Purchase-to-Tag Health recover their sample handoffs](docs/images/apps-operations.png)

## Quick start

Use [mise](https://mise.jdx.dev/) for pinned Node.js and Ruby. The full API stack also needs Docker Compose v2.

```bash
make bootstrap
make doctor
make up-d
```

`make bootstrap` installs the lockfile dependencies and creates `.env` from the local defaults when needed. See the [local Rails API guide](docs/rails-api-local.md) for curl examples.

### Local services

| Service | Default host address or port |
| --- | --- |
| Next.js | [Web app](http://localhost:3000) |
| Rails | [Health endpoint](http://localhost:3001/health) |
| Mailpit | [Inbox](http://localhost:8025) and SMTP on `1025` |
| PostgreSQL | `5433` |
| Redis | `6380` |
| Cassandra | `9042` |

### Credential-free demo runtime

Use the pinned Node.js toolchain and install the web lockfile dependencies.

```bash
mise install node@24.23.0
cd apps/web
mise exec node@24.23.0 -- npm ci
APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo mise exec node@24.23.0 -- npm run dev -- -p 3100
```

| Surface | Local URL |
|---|---|
| Entry | [Start the walkthrough](http://127.0.0.1:3100/) |
| Seeded dashboard | [The Sunday Dispatch](http://127.0.0.1:3100/dashboard) |
| Apps | [Welcome Sequence Health](http://127.0.0.1:3100/automations/integrations?app=welcome-sequence-health) |
| Public creator content | [Profile](http://127.0.0.1:3100/sunday-dispatch), [landing page](http://127.0.0.1:3100/p/sunday-dispatch), [form](http://127.0.0.1:3100/forms/demo-form-activation) |

The web server renders seeded public records. Interactive mutations use versioned browser-local repositories, with an in-memory fallback when IndexedDB is unavailable. The demo works without Rails or SaaS credentials. [Runtime architecture](design.md#34-runtime-and-public-content-resolution)

### Seed the full API runtime

With Rails and Sidekiq running, `bash scripts/demo_flow.sh` creates and publishes sample captures, seeds an audience, sends a reviewed broadcast to Mailpit, and verifies analytics and logout. Use `USER_EMAIL`, `USER_PASSWORD`, `USER_NAME`, `WORKSPACE_NAME`, and `WORKSPACE_HANDLE` to override the synthetic fixture defaults.

## Verification

Install Chromium once with `(cd apps/web && mise exec -- npx playwright install chromium)`. For API browser tests, allow the browser origin in Rails CORS and start the full stack.

```bash
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3201 make up-d
make check
make e2e-api
make e2e-demo
make performance
make validate-actions
mise exec -- ruby scripts/record_kit_repair.rb --verify /tmp/kit-repair-evidence.json
```

Run `make smoke-production-demo` with port 3100 free to smoke-test the compiled demo. The [deployment runbook](docs/deployment-runbook.md) owns current verification results, hosted gates, and rollback. The [recording outline](docs/kit-rate-limit-maintenance.md#record-the-demo) starts after the public release is verified.

## Architecture and code

The browser demo uses its own local repositories. In API mode, Rails and Sidekiq persist and process deliveries through the local stack.

```mermaid
flowchart LR
    subgraph Demo["Browser demo"]
        Vercel["Next.js on Vercel"] --> Browser["Browser-local repositories and fixtures"]
    end
    subgraph API["Local API mode"]
        Web["Next.js"] --> Rails["Rails API"]
        Rails --> Postgres["PostgreSQL"]
        Rails --> Redis["Redis queue"]
        Redis --> Sidekiq["Sidekiq workers"]
        Sidekiq --> Postgres
        Sidekiq --> Mailpit["Mailpit"]
        Rails -. optional event adapter .-> Cassandra["Cassandra"]
    end
```

| Area | Start here |
| --- | --- |
| Shared product behavior and runtime boundaries | [Product design](design.md#3-architecture-and-sequence-tables) |
| Apps UI and operational metrics | [Integration monitor](apps/web/components/integrations/IntegrationHealth.tsx) · [Operations panel](apps/web/components/integrations/AppsOperations.tsx) |
| Rails receipt processing and evidence | [Integration services](apps/api/app/services/welcome_sequence_health) · [Integration ADR](docs/adr/0001-credential-free-integration-processing.md) |
| Repair evidence and approval journey | [Independent verifier](scripts/record_kit_repair.rb) · [Browser regression](apps/web/e2e/maintenance-drill.spec.ts) |
| Creator-growth measurement | [Activation experiment](docs/activation-experiment.md) · [Growth Command Center](docs/growth-command-center.md) |
| Local API, data, and operations | [Rails examples](docs/rails-api-local.md) · [API contracts](design.md#8-api-surface-current) · [Docker Compose](compose.yml) |
| Delivery scope and follow-up | [Product roadmap](docs/product-growth-build-plan.md) · [Deployment runbook](docs/deployment-runbook.md) |

ESLint stays on the Next.js plugin-compatible 9.x line. [Web manifest](apps/web/package.json)
