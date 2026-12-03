# Kit Growth product roadmap

Kit Growth connects creator milestones to measurable experiments. A creator can inspect a signup-to-welcome handoff, and an operator can review the evidence and replay a failed integration delivery. [Reviewer walkthrough](../README.md#90-second-reviewer-walkthrough)

## Current local release candidate

- Open Welcome Sequence Health from the demo entry, Dashboard, or Apps. Signup and onboarding use the Sunday Dispatch workspace capture. Template previews use the seeded template content.
- Demo drafts, previews, publication, test submissions, and integration activity stay in browser storage. Rails writes use authenticated workspace repositories. Global experiment and flag writes require a configured platform operator. Published landing pages have stable URLs in the form `/p/~<UUID>`. Existing globally unique slug aliases stay bound to their original published page. [Runtime and public content](../design.md#34-runtime-and-public-content-resolution)
- Both broadcast paths present the rendered email and audience before approval. A matching revision and idempotency key freeze the message and recipients. Rails rechecks consent at delivery and records uncertain handoffs separately. The browser simulates broadcast state changes locally.
- With the certified PostgreSQL adapter, default and explicit workspace creation record `workspace_created`, and first publication of each capture records `capture_published`. Activation readouts join the workspace’s first observed publication to its exposure and use full observation windows for conversion rates. Older records can lack the required events. The optional Cassandra adapter has parity checks and supports event storage. Certified experiments and integration health require PostgreSQL. [Activation experiment](activation-experiment.md)
- The Growth Command Center labels its scenario metrics as illustrative and links creators to capture setup, a new broadcast, or the inactive subscriber view. [Growth Command Center](growth-command-center.md)
- Welcome Sequence Health measures unique monitored form opt-ins whose 24-hour enrollment window has elapsed. It shows pending opt-ins, median time to enroll, and freshness separately. Rails derives the report from the existing event store. Individual attempts preserve delivery and replay history, and the dispatcher recovers missed enqueues. [Integration processing decision](adr/0001-credential-free-integration-processing.md)
- Purchase-to-Tag Health runs the same agent repair and replay workflow using the tag handoff fixture. Its separate monitor measures tag confirmation per eligible sample order and keeps Welcome history independent. [Purchase walkthrough](../README.md#purchase-to-tag-health-walkthrough)
- Apps Operations summarizes completed deliveries, queue p95, recovery time, and human review time for both workflows. A missed sample opens an alert that clears when its approved repair succeeds. [Operations walkthrough](../README.md#apps-operations-dashboard)
- The repair rehearsal shows baseline failures and verified candidate results for the welcome and tag handoff fixtures. Its observed start and finish stay fixed when the evidence is refreshed. Approval links the reviewer, decision time, and evidence digest to the original signup and current connection. The resulting report and receipt update together, and replay preserves the recovered enrollment through event deduplication. [Repair walkthrough](kit-rate-limit-maintenance.md)
- Rails uses savepoint-backed subscriber creation, handles concurrent registration and magic-link requests, and protects broadcast approval, integration writes, and subscriber deletion with workspace-admin guards. Subscriber exports stream newest-first and mark escaped cells for safe re-import. [API contracts](../design.md#subscribers)
- Rails sends creator-authored incentives and applies a published capture’s tags after verified confirmation, including for returning subscribers. The local stack exercises signed unsubscribe, approved-link click tracking, and opt-in provider feedback with synthetic data. [Current release evidence](deployment-runbook.md#local-release-evidence)

The deployment runbook records the locally verified product commit and the observed public release separately. [Release evidence](deployment-runbook.md#local-release-evidence) · [Public release status](deployment-runbook.md#release-status)

## Verification

Start the local stack before running the checks. The API browser suite requires Rails and Sidekiq, and Rails must allow the browser origin in `CORS_ORIGINS`. With Chromium installed, run the checks from the repository root.

```bash
make check
make e2e-api
make e2e-demo
make smoke-production-demo
make performance
make validate-actions
mise exec -- ruby scripts/record_kit_repair.rb --verify /tmp/kit-repair-evidence.json
```

`E2E_API_URL` selects the API origin, and `E2E_WEB_PORT` changes the local Next.js test port. The release workflow builds prebuilt demo output on a runner without deployment credentials, verifies the staged artifact, and gates promotion on CI for the exact commit. [Deployment and rollback](deployment-runbook.md)

## Later phases

Use the enrollment and delivery evidence to prioritize signup-source cohorts and cross-app delivery health. Explore revenue attribution only when there is sufficient observed data. Live OAuth, public webhook registration, and App Store review are separate private phases.

### Private Rails follow-up

| Area | Remaining work |
| --- | --- |
| Mail operations | Verify downstream DKIM, one-click behavior, click links, and signed bounce and complaint delivery during an authorized private provider rollout. |
| Browser sessions | Move bearer storage behind an HttpOnly, same-origin session and design the CSRF and revocation paths together. |
| Capture incentives | If download hosting is needed, implement it as a separate media workflow. Incentive messages can include a sanitized resource link. |
| Subscriber analytics and search | Determine whether historical rollup coverage is sufficient for the remaining raw analytics reads. Add indexed search and cursor pagination while keeping the current list contract usable. |
| Broadcast scale | Move audience fingerprinting and snapshot selection into SQL. Define leased chunks and preserve the consent recheck, ambiguous-handoff handling, and replay safety under parallel delivery. |
