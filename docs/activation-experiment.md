# Activation experiment vertical slice

The activation experiment uses product milestones for conversion attribution and requires a platform operator for global writes. The original slice shipped in the July 4, 2026 demo. [Current release evidence](deployment-runbook.md#local-release-evidence)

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

The allocator records `experiment_assigned` when it assigns a workspace. The Dashboard records `experiment_exposed` after the relevant surface renders. Product publication records `capture_published`, which the readout attributes to an exposure when the timestamps qualify.

Exposure uses a compare-and-set update on `exposed_at`. Retried or concurrent calls reuse a deterministic event ID and produce one logical exposure. Control assignments are exposed even though the treatment component is absent; otherwise the comparison denominator would be biased.

### Kill switch

`FeatureFlags::Evaluator` denies activation when the flag is missing, disabled, or killed. After an operator activates `kill_switch`, assignment responses mark the treatment inactive and the API stops recording new exposures. The Dashboard picks up the state the next time it reads the assignment. Existing immutable assignments remain available for analysis. Set `PLATFORM_OPERATOR_USER_IDS` on Rails to a comma-separated list of immutable user UUIDs for global flag and experiment writes. The default empty list denies every global write. Operators still authenticate and supply a workspace they belong to. Workspace membership continues to authorize assignment and exposure for that workspace.

### Conversion and readout

With the certified PostgreSQL adapter, default and explicit workspace creation record `workspace_created`. The first transition of each form or landing page into published state records a canonical `capture_published` product event, including when a capture is created or updated as published. Workspace provisioning and capture publication each commit their milestone in the associated product transaction. Retries reuse stable event IDs.

The activation readout selects the workspace's earliest recorded capture publication and counts it once if it occurred at or after exposure and within the 24-hour eligibility window. Ending an experiment closes recruitment. Observations continue for existing exposures until each eligibility window closes. The readout also accepts legacy experiment-tagged capture events. Eligibility requires recorded history, so older workspaces can show a data-limited state.

Readouts include assignments, all exposures, mature exposures, pending exposures, unique converted workspace units, conversion rate, and descriptive treatment lift. Only mature exposures enter the rate and sample floor. An unchanged result can be cached for up to 15 minutes. Changes in window maturity or observed evidence produce a fresh result. Status definitions follow.

- `insufficient_evidence` until every variant reaches the minimum exposure floor;
- `directional` after the floor while recruitment or observation continues.
- `decision_ready` after the floor, explicit experiment completion, and closure of every exposure’s window.

Every readout states that it is descriptive and does not claim statistical significance. The public demo adds the stronger limitation that its results are simulated.

## Authenticated API

All routes require a bearer token and membership in the workspace identified by `X-Workspace-ID`.

| Method  | Route                             | Purpose                                                   |
| ------- | --------------------------------- | --------------------------------------------------------- |
| `GET`   | `/v1/experiments`                 | Inspect experiment definitions                            |
| `GET`   | `/v1/experiments/:key`            | Inspect one definition and variants                       |
| `POST`  | `/v1/experiments/:key/assignment` | Get or create the workspace's stable assignment           |
| `POST`  | `/v1/experiments/:key/exposure`   | Record rendering for an assignment owned by the workspace |
| `GET`   | `/v1/experiments/:key/readout`    | Get a fresh or safely cached aggregate readout            |
| `PATCH` | `/v1/experiments/:key`            | Platform operator allocation/sample/window update        |
| `POST`  | `/v1/experiments/:key/lifecycle`  | Platform operator lifecycle transition                    |
| `GET`   | `/v1/feature_flags/:key`          | Inspect effective flag state                              |
| `PATCH` | `/v1/feature_flags/:key`          | Platform operator enable/kill operation                    |

Cross-workspace assignment IDs are rejected by scoped lookup. The browser client sends the existing opaque bearer token and now fetches the API dashboard client-side, avoiding an unauthenticated server-render request.

## Local validation loop

Start and seed the complete stack:

```bash
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3201 make up-d
make wait
make seed
```

Run the focused checks after an experiment change.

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

Run the local browser checks with Chromium installed.

```bash
make e2e-api
make e2e-demo
make a11y
make visual
```

Vitest covers the treatment, progress semantics, browser-local exposure, and early readout. Playwright covers the current candidate on desktop Chromium and emulated Pixel 7. [Verification and release gates](deployment-runbook.md)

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
- the first observed publication counts once when exposure and the 24-hour window qualify;
- canonical creation and publication milestones, publication transaction rollback, and retry idempotency;
- insufficient-evidence and directional readout states;
- platform-operator authorization for global writes and workspace scoping for assignments;
- browser-local reset and exposure idempotency;
- accessible treatment progress and readout rendering.

## Original verification on July 3, 2026

- `make experiment-check`: 56 API contract examples and 4 focused web tests passed.
- Full Rails suite: 89 examples passed.
- Full web component/service suite: 8 tests passed.
- Next.js type generation, type checking, the lint error gate, and the production build passed in the original run.
- An authenticated local Docker run selected a treatment unit, recorded one exposure, published one form, attributed one conversion, returned `insufficient_evidence`, activated the kill switch, and observed `active: false`.

The local run produced this evidence.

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

- Readouts describe observed conversion and lift. A live decision framework needs its own statistical criteria.
- The credentialed Rails runtime is local. Public deployment serves the browser-local demo.
- PostgreSQL is the certified assignment and milestone store. Cassandra assignment and operational certification remain a separate phase.
