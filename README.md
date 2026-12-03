# Kit Growth

An independent product engineering prototype for creator growth and integration reliability. Start with a signup that never reaches its welcome sequence, inspect the repair evidence, and approve a replay that restores the missing enrollment.

[90-second reviewer walkthrough](#90-second-reviewer-walkthrough) · [Product design](design.md) · [Release evidence](docs/deployment-runbook.md#local-release-evidence)

| Runtime | What you can review |
|---|---|
| **Browser demo** | The Sunday Dispatch workspace, synthetic signup and purchase workflows, and browser-local state. Runs as a standalone Next.js app. [Start locally](#credential-free-demo-runtime) · [Public Vercel release](https://kit-growth.vercel.app/) |
| **Local Rails API** | The same product workflows backed by Rails, PostgreSQL, Redis, and Sidekiq. Mail goes to local Mailpit. [Quick start](#quick-start) |

Use the release record to identify which candidate is deployed publicly. The walkthroughs use synthetic Kit responses. The browser demo also simulates email, billing, and webhooks. [Deployment runbook](docs/deployment-runbook.md)

## 90-second reviewer walkthrough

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

## Quick start

Use [mise](https://mise.jdx.dev/) for pinned Node.js and Ruby. The full API stack also needs Docker Compose v2.

```bash
make bootstrap
make doctor
make up-d
```

`make bootstrap` installs the lockfile dependencies and creates `.env` from the local defaults when needed. Open the [web app](http://localhost:3000), [Rails health endpoint](http://localhost:3001/health), or [Mailpit inbox](http://localhost:8025). The [local Rails API guide](docs/rails-api-local.md) provides curl examples.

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

| Area | Start here |
|---|---|
| Shared product behavior and runtime boundaries | [Product design](design.md#3-architecture-and-sequence-tables) |
| Apps UI and operational metrics | [Integration monitor](apps/web/components/integrations/IntegrationHealth.tsx) · [Operations panel](apps/web/components/integrations/AppsOperations.tsx) |
| Rails receipt processing and evidence | [Integration services](apps/api/app/services/welcome_sequence_health) · [Integration ADR](docs/adr/0001-credential-free-integration-processing.md) |
| Repair evidence and approval journey | [Independent verifier](scripts/record_kit_repair.rb) · [Browser regression](apps/web/e2e/maintenance-drill.spec.ts) |
| Creator-growth measurement | [Activation experiment](docs/activation-experiment.md) · [Growth Command Center](docs/growth-command-center.md) |
| Local API, data, and operations | [Rails examples](docs/rails-api-local.md) · [API contracts](design.md#8-api-surface-current) · [Docker Compose](compose.yml) |
| Delivery scope and follow-up | [Product roadmap](docs/product-growth-build-plan.md) · [Deployment runbook](docs/deployment-runbook.md) |

### Dependency compatibility decisions

- Node.js 24.23.0 and Ruby 4.0.10 are pinned in [`.tool-versions`](.tool-versions).
- The web app uses Next.js 16.5.0, React 19.3.1, TypeScript 6.0.3, and Tailwind CSS 4.3.5. ESLint stays on the Next.js plugin-compatible 9.x line. [Web manifest](apps/web/package.json)
- Rails 8.1.4.1 runs with Sidekiq and Redis. PostgreSQL 18.7 is the default event store. Cassandra 4.1.12 is an optional adapter with parity tests. [Ruby lockfile](apps/api/Gemfile.lock) · [Docker Compose](compose.yml)
