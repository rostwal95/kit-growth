# Kit Growth agent guide

## Mission

Build a creator-growth prototype that connects milestones to measurable experiments and makes integration failures visible. Welcome Sequence Health and Purchase-to-Tag Health use the same auditable repair and replay workflow. Keep the full Rails stack reproducible locally and the public Vercel demo credential-free.

Use the [product roadmap](docs/product-growth-build-plan.md) for scope and the [design documentation](design.md) and [integration ADR](docs/adr/0001-credential-free-integration-processing.md) for implementation contracts. The [README](README.md) owns the reviewer walkthrough and local setup.

## Repository map

- [`apps/web`](apps/web/AGENTS.md) holds the Next.js UI, browser-local demo repositories, and Chromium journeys.
- [`apps/api`](apps/api/AGENTS.md) holds the Rails API, Sidekiq jobs, metrics, and provider adapters.
- [`compose.yml`](compose.yml) and `docker/` describe the local stack and service initialization.
- `scripts/` holds repeatable demo, repair, and release checks. `.github/workflows/` defines CI and deployment gates.
- `docs/` holds the roadmap, ADRs, runbooks, and measurement notes.

## Non-negotiables

- Local product development and CI verification use synthetic data and require no SaaS credentials. Hosted publishing credentials are scoped to the release workflow.
- The public Vercel demo uses same-origin assets and browser-local state. It runs independently of Rails and external services.
- Keep simulated effects visible. Live provider use belongs in an explicitly authorized private rollout.
- Never commit secrets, tokens, real customer data, or unredacted API responses.
- Use the existing event system as the source of truth. Keep derived metrics rebuildable and replay idempotent.
- One writer owns a file set at a time.
- Preserve unrelated user changes in a dirty worktree.

## Runtime modes

| Mode | Flags | Behavior |
| --- | --- | --- |
| API | `APP_RUNTIME=api`, `NEXT_PUBLIC_APP_RUNTIME=api` | Local Rails and Sidekiq. PostgreSQL is the default event store. Local mail goes to Mailpit. |
| Demo | `APP_RUNTIME=demo`, `NEXT_PUBLIC_APP_RUNTIME=demo` | Standalone Next.js with seeded records, browser-local mutations, and simulated mail, billing, webhooks, and Kit calls. |

Shared UI behavior must be verified in both modes.

## Integration repair evidence

Bind approval to the reviewed delivery, current connection, and evidence digest. Preserve attempt history and deduplicate events on replay. Keep the observed repair interval, simulated HTTP retry clock, and human review duration distinct. When changing the adapter or fixtures, follow the [repair rehearsal and verification guide](docs/kit-rate-limit-maintenance.md).

## Required checks

Use [the pinned toolchain](.tool-versions). Run the smallest relevant checks while iterating, then the phase exit checks documented in the roadmap.

```bash
make check
make e2e-api
make e2e-demo
```

UI changes also require accessibility and visual verification. Data, event, job, auth, or adapter changes require the appropriate integration and idempotency tests.

For release work, follow the [deployment runbook](docs/deployment-runbook.md). Verify the production demo build, protected staging, the candidate SHA, and the raw workspace poster. Record the demo video after the promoted alias passes those checks.

## Task contract

Before editing, state the goal, context, constraints, done criteria, expected files, and test strategy. Include the rollback or kill-switch path when relevant.

## Definition of done

- Requested behavior works, including failure and empty states.
- Tests cover the changed contract.
- Relevant local checks pass and evidence is recorded.
- Documentation matches implementation.
- No unexpected external request or secret is introduced.
- The final diff is reviewed for correctness, security, accessibility, and scope.

