# Growth Command Center

The Growth Command Center links workspace-inferred scenarios to relevant creator workflows. The original slice shipped in the July 4, 2026 demo. [Current release evidence](deployment-runbook.md#local-release-evidence)

## Decision contract

The command center answers five questions in one flow:

1. Where is the largest creator drop-off?
2. How large is the opportunity?
3. Which experiment addresses it?
4. What does the current readout show?
5. Is the underlying measurement reliable enough to act?

The page puts the journey, opportunity score inputs, experiment hypothesis, limitations, and data-quality state beside one another.

## Scenario model

Three deterministic, explicitly illustrative scenarios are available:

- `new_creator`: large first-publication drop-off;
- `growing_creator`: healthy activation with a first-send opportunity;
- `at_risk_creator`: strong historical activation with weak week-four retention.

Rails and the browser demo ship their own copy of the scenario fixtures so either build context can run independently. Rails and Vitest compare the parsed JSON values. [Rails fixtures](../apps/api/config/growth_scenarios.json) · [Demo fixtures](../apps/web/lib/demo/growthScenarios.json)

The complete payload sets `meta.illustrative: true` for the scenario data. With no explicit selection, Rails chooses `at_risk_creator` if the latest workspace event is more than 30 days old, `growing_creator` if the workspace has subscribers or a published form, and `new_creator` otherwise. The demo defaults to its stored browser scenario. The picker allows explicit scenario exploration in both runtimes.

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

Use the score to compare the illustrative opportunities within the selected scenario.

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

- an orientation header with scenario and window controls;
- outcome cards for activation, time to value, week-four retention, and illustrative revenue;
- an accessible CSS funnel with expandable metric definitions;
- a next-best-opportunity card exposing every score input;
- experiment and readout cards with sample floors and limitations;
- a semantic cohort table plus mobile card alternative;
- a prominent data-quality state;
- loading and error states, plus empty, permission, and stale presentations that can be exercised explicitly;
- reduced-motion-safe loading and progress behavior.

The **Next action** opens capture setup for new creators, a new broadcast for growing creators, and the inactive subscriber view for at-risk creators. The broadcast action uses send history to choose the first or next broadcast label when that history is available.

The command center fetches authenticated API data in the browser in API mode. Demo mode reads the same service contract from IndexedDB-backed deterministic fixtures without a Rails or external provider request.

## Local validation loop

Run the focused checks after a measurement or scenario change.

```bash
make growth-check
```

From the running local stack, seed the workspace and run the acceptance checks.

```bash
make seed
make check
make smoke
make smoke-production-demo
make validate-actions
git diff --check
```

Run the browser checks with Chromium installed.

```bash
make e2e-demo
make a11y
make visual
```

Playwright exercises navigation, filters, simulations, Axe checks, responsive hit targets, and screenshots on desktop Chromium and emulated Pixel 7. [Verification and release gates](deployment-runbook.md)

## Coverage and original acceptance evidence

- API/demo fixture parity is asserted in both Rails and Vitest.
- API request specs cover full and focused endpoints, authorization inheritance, range scaling, traceability, data quality, readout linkage, and invalid filters.
- Component tests cover the full decision narrative, scenario changes, range recalculation, and stale-data warning.
- The production-demo smoke now verifies `/dashboard/insights` as well as the public entry.

The original slice passed 43 API examples and five focused web tests under `make growth-check`. Its full regression passed 102 Rails examples and 13 web tests. An authenticated local Docker response returned the `growing_creator`/`7d` scenario with 30 eligible units, a score of 0.84, a linked activation experiment, contract and readout, and `data_quality: ready`. [Current release evidence](deployment-runbook.md#local-release-evidence)
