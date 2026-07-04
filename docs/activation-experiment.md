# Activation experiment vertical slice

Status: Phase 5 implementation complete locally on 2026-07-03 and included in the production Vercel release on 2026-07-04.

## Product hypothesis

Showing an eligible new workspace a focused three-step activation checklist will increase first capture publication within 24 hours. The primary metric is the versioned `activation.capture_published_24h` contract. A workspace must have a canonical `workspace_created` event, must not have published before eligibility, must be inside the 24-hour window, and must pass the measurement data-quality gate.

The treatment guides the creator through profile setup, capture creation, and publication. The control retains the current dashboard. Both variants record an exposure only after their relevant dashboard surface renders.

## Runtime behavior

The API runtime owns the experiment definition, flag, assignment, exposure, conversion event, and readout. The credential-free demo implements the same web service contract with browser-local deterministic fixtures. It never contacts the Rails API or an external provider.

The seeded development workspace is marked `internal_test_workspace` and is excluded from real experiment assignment. The public demo deliberately shows a labeled simulated treatment and an illustrative insufficient-evidence readout. This prevents fixture activity from being mistaken for evidence.

### Experiment lifecycle

Experiments move through `draft -> running -> paused -> running` or `running/paused -> completed`. Completed experiments are terminal. Invalid transitions return a safe validation error. Assignment is possible only while the experiment is running, inside its configured time window, and while the feature flag evaluates true.

### Assignment contract

The allocator hashes:

```text
experiment UUID : allocation version : unit type : unit UUID
```

The first 64 bits of the SHA-256 digest select a basis-point bucket. Variant weights must total 10,000. A database uniqueness constraint permits one assignment per experiment and unit. The assignment stores the allocation version and eligibility time and cannot change variant, unit, version, or assignment time. Increasing the allocation version changes allocation only for new units; existing assignments remain stable.

### Assignment versus exposure

Assignment and exposure are separate operations and separate registered events:

- `experiment_assigned` proves allocation;
- `experiment_exposed` proves the relevant surface rendered;
- `capture_published` records the primary outcome after exposure.

Exposure uses a compare-and-set update on `exposed_at`. Retried or concurrent calls reuse a deterministic event ID and produce one logical exposure. Control assignments are exposed even though the treatment component is absent; otherwise the comparison denominator would be biased.

### Kill switch

`FeatureFlags::Evaluator` fails closed when the flag is missing, disabled, or killed. Activating `kill_switch` immediately makes both assignment rendering and new exposure recording inactive. Existing immutable assignments remain available for analysis. Only workspace owners/admins can change the flag in this prototype.

### Conversion and readout

Publishing a form or landing page records `capture_published` only when the workspace has an exposed assignment and the action is inside 24 hours of eligibility. Product publication and event persistence share a PostgreSQL transaction, so a projection failure rolls publication back. Retrying an already published capture does not duplicate the conversion.

Readouts include assignments, exposures, unique converted workspace units, conversion rate, and descriptive treatment lift. They are cached for at most 15 minutes and invalidated by a newer assignment, exposure, or experiment event. A readout is:

- `insufficient_evidence` until every variant reaches the minimum exposure floor;
- `directional` after the floor while the experiment is running;
- `decision_ready` only after the floor and explicit experiment completion.

Every readout states that it is descriptive and does not claim statistical significance. The public demo adds the stronger limitation that its results are simulated.

## Authenticated API

All routes require a bearer token plus a workspace membership header:

| Method  | Route                             | Purpose                                                   |
| ------- | --------------------------------- | --------------------------------------------------------- |
| `GET`   | `/v1/experiments`                 | Inspect experiment definitions                            |
| `GET`   | `/v1/experiments/:key`            | Inspect one definition and variants                       |
| `POST`  | `/v1/experiments/:key/assignment` | Get or create the workspace's stable assignment           |
| `POST`  | `/v1/experiments/:key/exposure`   | Record rendering for an assignment owned by the workspace |
| `GET`   | `/v1/experiments/:key/readout`    | Get a fresh or safely cached aggregate readout            |
| `PATCH` | `/v1/experiments/:key`            | Admin-only allocation/sample/window update                |
| `POST`  | `/v1/experiments/:key/lifecycle`  | Admin-only lifecycle transition                           |
| `GET`   | `/v1/feature_flags/:key`          | Inspect effective flag state                              |
| `PATCH` | `/v1/feature_flags/:key`          | Admin-only enable/kill operation                          |

Cross-workspace assignment IDs are rejected by scoped lookup. The browser client sends the existing opaque bearer token and now fetches the API dashboard client-side, avoiding an unauthenticated server-render request.

## Local validation loop

Start and seed the complete stack:

```bash
COMPOSE_PROFILES=full make up-d
make wait
make seed
```

Run the focused Phase 5 loop after every experiment change:

```bash
make experiment-check
```

Run the complete regression, security, and production-demo loop before accepting the slice:

```bash
make check
make smoke
make smoke-production-demo
make validate-actions
git diff --check
```

Where a policy-compatible browser is available, also run:

```bash
make e2e-api
make e2e-demo
make a11y
make visual
```

The component treatment, progress semantics, browser-local exposure, and early readout are covered by Vitest. After explicit user authorization, the local Playwright matrix also passed on desktop Chromium and Pixel 7 emulation; those definitions remain part of CI and the final public-preview audit.

## Required test coverage

The focused suite proves:

- deterministic allocation independent of persistence;
- allocation-version participation in the hash;
- one immutable assignment per experiment unit;
- old assignments remain on their original allocation version;
- assignment and exposure are different operations;
- repeated exposure produces one event;
- both control and treatment API behavior;
- missing, disabled, and killed flags fail closed;
- internal, missing, previously converted, and expired eligibility states;
- only exposed conversions inside the 24-hour window count;
- publish/event transaction rollback and retry idempotency;
- insufficient-evidence and directional readout states;
- owner/admin mutation enforcement;
- browser-local reset and exposure idempotency;
- accessible treatment progress and readout rendering.

## Verification evidence — 2026-07-03

- `make experiment-check`: 56 API contract examples and 4 focused web tests passed.
- Full Rails suite: 89 examples passed.
- Full web component/service suite: 8 tests passed.
- Next.js type generation/typecheck, lint error gate, and production build passed; the accepted baseline remains 159 warnings and zero errors.
- Authenticated live Docker proof selected a treatment unit, recorded one exposure, published one form, attributed one conversion, returned `insufficient_evidence`, activated the kill switch, and observed `active: false`.
- Live proof output:

```json
{
  "variant": "treatment",
  "treatment_rendered": true,
  "exposure_recorded": true,
  "published_status": "published",
  "readout_status": "insufficient_evidence",
  "attributed_conversions": 1,
  "kill_switch_reason": "kill_switch_active",
  "active_after_kill": false
}
```

## Known limits before a real launch

- The experiment operator route currently trusts workspace owner/admin status; a real global experiment console needs a distinct internal operator role.
- Readouts are descriptive, not a substitute for a statistical decision framework.
- The production credentialed web runtime still needs the planned same-origin BFF or secure HttpOnly cookie before internet exposure. The final public demo has no credentials.
- Cassandra remains fail-closed for live experiment assignment even though its event repository contract has parity; operational rebuild and monitoring certification are still required.
