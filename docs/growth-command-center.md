# Growth Command Center

Status: Phase 6 implementation complete locally on 2026-07-03 and released to production on 2026-07-04. Post-remediation public screenshot capture remains outstanding because the managed browser cannot open the public target.

## Decision contract

The command center answers five questions in one flow:

1. Where is the largest creator drop-off?
2. How large is the opportunity?
3. Which experiment addresses it?
4. What does the current readout show?
5. Is the underlying measurement reliable enough to act?

The page is a decision surface, not another generic analytics dashboard. It puts the journey, opportunity score inputs, experiment hypothesis, limitations, and data-quality state beside one another.

## Scenario model

Three deterministic, explicitly illustrative scenarios are available:

- `new_creator`: large first-publication drop-off;
- `growing_creator`: healthy activation with a first-send opportunity;
- `at_risk_creator`: strong historical activation with weak week-four retention.

API fixtures live at `apps/api/config/growth_scenarios.json`. The credential-free demo copy lives at `apps/web/lib/demo/growthScenarios.json`. Both Rails and Vitest assert that the copies are byte-equivalent as parsed JSON. This duplication is intentional because each Docker/Vercel build context is self-contained; parity tests prevent drift.

Every response is labeled `illustrative: true`. The API's default scenario is inferred from the current workspace, while explicit scenario selection is available for local product exploration. No fixture is presented as observed customer evidence.

## Filters and calculations

Supported windows are `7d`, `30d`, and `90d`. Count values use deterministic factors of `0.3`, `1.0`, and `2.4`. After scaling, both runtimes recalculate:

- funnel conversion and drop-off;
- cohort activation and week-four retention;
- opportunity reach;
- opportunity score.

Opportunity score is displayed with all inputs:

```text
reach * expected impact * confidence / effort
```

It is a prioritization aid, not a claim of scientific certainty.

## Traceability

Every funnel stage carries:

- a stable key and human label;
- definition;
- source event names;
- optional machine-readable metric-contract key;
- current count, prior-stage rate, and drop-off.

The first-publication stage links to `activation.capture_published_24h`. The command center also returns the matching full contract, current experiment, current readout, recent readout history, and live workspace data-quality result.

## API surface

All routes inherit bearer-token and workspace authorization:

| Route                           | Response                               |
| ------------------------------- | -------------------------------------- |
| `GET /v1/growth/command-center` | Complete decision payload              |
| `GET /v1/growth/funnel`         | Traceable funnel stages                |
| `GET /v1/growth/cohorts`        | Activation/retention cohorts           |
| `GET /v1/growth/opportunities`  | Ranked transparent opportunity inputs  |
| `GET /v1/growth/readouts`       | Current and recent experiment readouts |
| `GET /v1/growth/data-quality`   | Live measurement gate                  |
| `GET /v1/metric_contracts`      | Machine-readable metric definitions    |

Query parameters:

```text
scenario=new_creator|growing_creator|at_risk_creator
range=7d|30d|90d
```

Invalid filters return `422 invalid_growth_query`; the API never silently substitutes a different dataset.

## UX behavior

The responsive page at `/dashboard/insights` provides:

- a focused dark orientation header with scenario and window controls;
- outcome cards for activation, time to value, week-four retention, and illustrative revenue;
- an accessible CSS funnel with expandable metric definitions;
- a next-best-opportunity card exposing every score input;
- experiment and readout cards with sample floors and limitations;
- a semantic cohort table plus mobile card alternative;
- a prominent data-quality state;
- explicit loading, empty, error, permission, stale, and not-ready states;
- reduced-motion-safe loading and progress behavior.

The command center fetches authenticated API data in the browser in API mode, using the existing opaque token. Demo mode reads the same service contract from IndexedDB-backed deterministic fixtures and makes no network request.

## Local validation loop

Focused Phase 6 loop:

```bash
make growth-check
```

Complete local acceptance loop:

```bash
make seed
make check
make smoke
make smoke-production-demo
make validate-actions
git diff --check
```

Browser-capable environments should additionally run:

```bash
make e2e-demo
make a11y
make visual
```

The managed in-app browser rejects programmatic localhost inspection, but the repository Playwright suite was executed after explicit user authorization. Desktop Chromium and Pixel 7 emulation now cover navigation, filters, simulations, axe checks, responsive hit targets, and screenshots locally; the same suite will be repeated against the final public HTTPS preview.

## Acceptance evidence

- API/demo fixture parity is asserted in both Rails and Vitest.
- API request specs cover full and focused endpoints, authorization inheritance, range scaling, traceability, data quality, readout linkage, and invalid filters.
- Component tests cover the full decision narrative, scenario changes, range recalculation, and stale-data warning.
- The production-demo smoke now verifies `/dashboard/insights` as well as the public entry.
- `make growth-check`: 43 API examples and 5 focused web tests passed.
- Full regression: 102 Rails examples and 13 web tests passed.
- Next.js production build, lint error gate, typecheck, RuboCop error gate, Brakeman, and dependency audit passed without a new finding.
- Live authenticated Docker response returned the `growing_creator`/`7d` scenario with 30 eligible units, a score of 0.84, linked activation experiment/contract/readout, and `data_quality: ready`.
- Local stack smoke, production-demo smoke, workflow validation, and `git diff --check` passed.
