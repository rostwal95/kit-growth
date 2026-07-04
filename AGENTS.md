# Kit Builders agent guide

## Mission

Build a polished creator-growth product that connects creator milestones to measurable experiments. Keep the full Rails stack reproducible locally and the public Vercel demo credential-free.

The detailed implementation source of truth is `docs/product-growth-build-plan.md`. Architectural decisions live in `docs/adr/`.

## Repository map

- `apps/web`: Next.js product UI and browser demo runtime.
- `apps/api`: Rails API, jobs, metrics, and API-mode providers.
- `docker`: local service initialization.
- `scripts`: repeatable demo and verification workflows.
- `docs`: roadmap, ADRs, metric contracts, plans, audits, and readouts.

## Non-negotiables

- Local development and CI must not require outbound SaaS credentials.
- Vercel runs `demo` mode and must not depend on Rails or external services.
- External effects are visibly simulated unless a private live mode is explicitly requested.
- Never commit secrets, tokens, real customer data, or unredacted API responses.
- Raw events are the source of truth; derived metrics must be rebuildable.
- Do not create a second metric-event source beside the existing event system.
- One writer owns a file set at a time.
- Preserve unrelated user changes in a dirty worktree.

## Runtime modes

- `APP_RUNTIME=api`, `NEXT_PUBLIC_APP_RUNTIME=api`: full local Rails path.
- `APP_RUNTIME=demo`, `NEXT_PUBLIC_APP_RUNTIME=demo`: browser-local public demo.

Shared UI behavior must be verified in both modes.

## Required checks

Run the smallest relevant checks while iterating, then the phase exit checks documented in the roadmap.

```bash
make check
make e2e-api
make e2e-demo
```

UI changes also require accessibility and visual verification. Data, event, job, auth, or adapter changes require the appropriate integration and idempotency tests.

## Task contract

Before editing, state:

- goal;
- context;
- constraints;
- done criteria;
- expected files;
- test strategy;
- rollback or kill-switch path when relevant.

## Definition of done

- Requested behavior works, including failure and empty states.
- Tests cover the changed contract.
- Relevant local checks pass and evidence is recorded.
- Documentation matches implementation.
- No unexpected external request or secret is introduced.
- The final diff is reviewed for correctness, security, accessibility, and scope.

