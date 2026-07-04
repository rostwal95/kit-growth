# Vercel deployment runbook

The Vercel artifact is the credential-free Next.js demo in `apps/web`. Rails and its data services remain local in this phase.

## One-time setup

1. Authenticate a maintainer: `npx --yes vercel@54.20.1 login`.
2. From `apps/web`, link or create the Vercel project with `npx --yes vercel@54.20.1 link`.
3. Set the Vercel project root to `apps/web`.
4. Configure preview and production values:
   - `APP_RUNTIME=demo`
   - `NEXT_PUBLIC_APP_RUNTIME=demo`
   - `NEXT_PUBLIC_EXTERNAL_EGRESS=disabled`
5. In Vercel's project settings, create a Protection Bypass for Automation secret. Add it to GitHub's `preview` and `production` environments as `VERCEL_AUTOMATION_BYPASS_SECRET`.
6. Add environment secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` to both GitHub environments. The workflows deliberately fail their first post-checkout step when any required value, including the automation bypass secret, is absent.
7. Protect the production environment and require the CI result before deployment.

## Local release proof

```bash
make build-demo
make smoke-production-demo
make validate-actions
```

After a deployment exists, run the same route, header, interaction, and accessibility checks used by CI:

```bash
make smoke-public URL=https://your-preview.vercel.app
mise exec -- bash scripts/smoke_vercel_deployment.sh https://protected-preview.vercel.app
cd apps/web
E2E_RUNTIME=demo \
E2E_BASE_URL=https://protected-preview.vercel.app \
VERCEL_AUTOMATION_BYPASS_SECRET=replace-with-local-secret \
npm run test:e2e
```

## Preview flow

Open an internal pull request. `.github/workflows/deploy-preview.yml` installs from the lockfile, runs the complete web check and local browser journey, builds with the pinned Vercel CLI, and deploys a preview. It uses Vercel's authenticated automation bypass for route/header smoke and browser checks, so normal preview URLs can remain protected. The desktop/mobile browser report is retained for 14 days. Forks do not receive deployment secrets.

## Production flow

A protected push to `main` builds a staged production artifact, validates its protected routes, security headers, interactions, accessibility checks, and same-origin-only network contract with the automation bypass, and only then promotes it to the public production domain. The prior deployment remains available for rollback.

## Visual audit gate

Save final public-preview screenshots and the combined UX/accessibility findings in `docs/ux-audit/`. Audit the entry page, seeded dashboard, Growth Command Center, and Kit contract explorer on desktop and mobile before production promotion. Findings that block the primary journey, keyboard access, readable reflow, or honest credential-free behavior must be fixed and re-tested before promotion.

## Current deployment status

- Project: `rostwal95s-projects/kit-growth`
- Public production URL: `https://kit-growth.vercel.app`
- Current production deployment: `dpl_MQczrNFsZE2PrmrXwvKkALo4cgEK`
- Immutable deployment URL: `https://kit-growth-p0a5or1jy-rostwal95s-projects.vercel.app`
- Release commit: `96631ce` (`updated docs`; product code from `65cdeb8`)
- Previous rollback deployment: `dpl_B98ZrNcSqGPhGvnyEmpBQyuo5SJF`
- Runtime confirmed by deployment inspection: Node.js 24
- Public and protected smoke checks pass for Entry, Dashboard, Insights, Subscribers, Integrations, Login, Creator Profile, published landing page, published form, and all required security headers
- Deployed Playwright verification passed 28 demo cases across desktop Chrome and Pixel 7; the two API-runtime-only cases were correctly skipped
- GitHub environments: `preview` and `production` created; `production` is restricted to protected branches
- GitHub environment secrets already set: `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`
- Remaining setup: create a durable Vercel access token and an automation bypass secret, then add `VERCEL_TOKEN` and `VERCEL_AUTOMATION_BYPASS_SECRET` to both GitHub environments
- Automated deployed accessibility and browser gates are complete for this release. The remaining evidence task is the curated post-remediation screenshot audit in the managed in-app Browser, whose policy currently blocks the target.

### 2026-07-04 bootstrap incident

The first UX-remediation release reused the demo record-schema version as the IndexedDB database version. An older tab could therefore hold the prior database connection open and block the upgrade request, leaving `/demo` on its loading state indefinitely. The hotfix separates record migration from database versioning, opens the existing database without requesting an upgrade, falls back to deterministic in-memory state when IndexedDB is blocked or unavailable, and uses a three-second navigation watchdog. Regression tests cover an open v2 connection, unavailable IndexedDB, and a never-resolving bootstrap.
