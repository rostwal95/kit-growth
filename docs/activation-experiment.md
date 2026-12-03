# Activation experiment vertical slice

The activation experiment uses recorded product milestones to attribute first capture publication. The local seed defines `activation-checklist-v1` with a 50/50 control and treatment split and a minimum of 20 mature exposures per variant. [Seed definition](../apps/api/db/seeds.rb) · [Current release evidence](deployment-runbook.md#local-release-evidence)

## Product hypothesis

Showing an eligible new workspace a focused three-step activation checklist will increase first capture publication within 24 hours. A workspace qualifies for recruitment when its recorded `workspace_created` milestone is within the 24-hour window, the workspace has no publication before that milestone, and the measurement data-quality gate passes. The milestone establishes `eligible_at`. The primary metric contract defines the eligible workspace population. The experiment readout compares fully observed exposures in that population. [Metric contract](../apps/api/config/metric_contracts/activation.capture_published_24h.yml) · [Eligibility service](../apps/api/app/services/experiments/eligibility.rb)

The treatment guides the creator through profile setup, capture creation, and publication. The control retains the current dashboard. Both variants record an exposure only after their relevant dashboard surface renders.

## Runtime behavior

The API runtime owns the experiment definition, flag, assignment, exposure, conversion event, and readout. The credential-free demo implements the same web service contract with browser-local deterministic fixtures. It never contacts the Rails API or an external provider.

On a fresh seed, the example workspace's eligibility event carries `internal_test_workspace: true` and is excluded from assignment. Use a newly provisioned synthetic workspace in the local API to exercise eligibility and allocation. The browser demo has a seeded treatment and a simulated insufficient-evidence readout.

### Experiment lifecycle

Experiments can start from `draft`, pause from `running`, resume from `paused`, and complete from `running` or `paused`. Repeating the current lifecycle action is allowed. Completed experiments are terminal. Invalid transitions return HTTP 422 with `invalid_experiment_transition`. New recruitment requires a running experiment, an open experiment time window, an enabled feature flag, and an eligible workspace. An existing assignment remains stable and is returned with `active: false` when the experiment or flag gate is inactive. [Experiment lifecycle](../apps/api/app/models/experiment.rb) · [Assignment service](../apps/api/app/services/experiments/assignment_service.rb)

### Assignment contract

The allocator hashes:

```text
experiment UUID : allocation version : unit type : unit UUID
```

The first 64 bits of the SHA-256 digest select a basis-point bucket. Variant weights must total 10,000. A database uniqueness constraint permits one assignment per experiment and unit. The assignment keeps its variant, unit, allocation version, eligibility time, and assignment time. Increasing the allocation version only changes the bucket calculation for new units.

### Assignment versus exposure

The allocator records `experiment_assigned` when it assigns a workspace. The Dashboard records `experiment_exposed` after the relevant surface renders. Product publication records `capture_published`, which the readout attributes to an exposure when the timestamps qualify.

Exposure uses a compare-and-set update on `exposed_at`. Retried or concurrent calls reuse a deterministic event ID and produce one logical exposure. Control assignments are exposed even though the treatment component is absent; otherwise the comparison denominator would be biased.

### Kill switch

`FeatureFlags::Evaluator` denies activation when the flag is missing, disabled, or killed. After an operator activates `kill_switch`, assignment responses mark the treatment inactive and the API stops recording new exposures. The Dashboard picks up the state the next time it reads the assignment. Existing immutable assignments remain available for analysis. Set `PLATFORM_OPERATOR_USER_IDS` on Rails to a comma-separated list of immutable user UUIDs for global flag and experiment writes. The default empty list denies every global write. Operators still authenticate and supply a workspace they belong to. Workspace membership continues to authorize assignment and exposure for that workspace.

### Conversion and readout

With the certified PostgreSQL adapter, default and explicit workspace creation record `workspace_created`. The first transition of each form or landing page into published state records a canonical `capture_published` product event, including when a capture is created or updated as published. Workspace provisioning and capture publication each commit their milestone in the associated product transaction. Retries reuse stable event IDs.

The activation readout selects the workspace's earliest recorded `capture_published` from product actions and legacy events tagged to this experiment. It counts that first publication once if it occurred at or after exposure and within the 24-hour window starting at `eligible_at`. Existing exposures continue to mature after recruitment closes. Older workspaces without the eligibility milestone can show a data-limited state. [Readout service](../apps/api/app/services/experiments/readout_service.rb)

Readouts include assignments, in-window exposures, mature exposures, pending exposures, unique converted workspaces, conversion rate, and descriptive treatment lift. Mature exposures enter the rate and sample floor. The separate `conversion_event_count` counts observed conversion events across the assigned workspaces before attribution. An unchanged result can be reused for up to 15 minutes, subject to the experiment's last update. Changes in maturity or observed evidence produce a fresh result.

- `insufficient_evidence` until every variant reaches the minimum exposure floor.
- `directional` once the floor is met while the experiment is incomplete or exposures are still pending.
- `decision_ready` once the floor is met, the experiment is completed, and all exposure windows have closed.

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

Assignment uses the authenticated workspace as its unit. Exposure requires `assignment_id` from that workspace and experiment. The readout aggregates across the experiment's variants and assigned workspaces. The browser fetches the Rails dashboard using its opaque bearer token. [Local authentication examples](rails-api-local.md#create-a-user-and-sign-in)

## Local validation loop

Start and seed the [local stack](../README.md#quick-start). The seed restores the fixture experiment and flag defaults.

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

The experiment, milestone, and browser tests cover:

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
- insufficient-evidence, directional, and decision-ready readout states;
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
