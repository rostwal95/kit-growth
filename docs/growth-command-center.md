# Growth Command Center

The Growth Command Center links illustrative creator scenarios to product actions and shows the evidence available for the activation experiment. In API mode the scenario figures and the experiment evidence have separate sources. [Current release evidence](deployment-runbook.md#local-release-evidence)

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

- `new_creator` models a large first-publication drop-off.
- `growing_creator` models healthy activation with an opportunity to send a broadcast.
- `at_risk_creator` models strong historical activation with weak week-four retention.

Rails and the browser demo ship their own copy of the scenario fixtures so either build context can run independently. Rails and Vitest compare the parsed JSON values. [Rails fixtures](../apps/api/config/growth_scenarios.json) · [Demo fixtures](../apps/web/lib/demo/growthScenarios.json)

Both runtimes set `meta.illustrative: true` for scenario data. When the request omits the scenario, Rails infers it from the workspace in this order.

1. Choose `at_risk_creator` if the latest workspace event is more than 30 days old.
2. Choose `growing_creator` if the workspace has subscribers or a published form.
3. Otherwise choose `new_creator`.

The browser demo starts from its stored scenario, initially `growing_creator` in the seeded Sunday Dispatch workspace. The picker changes the scenario under review in either runtime. [Rails command center](../apps/api/app/services/growth/command_center.rb) · [Browser command center](../apps/web/lib/demo/growth.ts)

## Filters and calculations

Supported windows are `7d`, `30d`, and `90d`, with `30d` as the default. These selectors scale the scenario fixtures, using factors of `0.3`, `1.0`, and `2.4` for eligible workspace counts, illustrative revenue, funnel counts, cohort counts, and opportunity reach. The overview activation rate, time to value, and retention rate stay at their scenario values. Both runtimes recalculate the following from the scaled counts.

- Funnel conversion from the previous stage and the number of units lost.
- Cohort activation from eligible workspaces and week-four retention from activated workspaces.
- Opportunity score, ranked highest first.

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

The first-publication stage links to `activation.capture_published_24h`. The API includes the matching registered contract, the activation experiment and experiment-wide readout when present, and up to five recent readouts. It separately checks data quality for the authenticated workspace, including event coverage, schema versions, adapter certification, and rollup consistency. The browser demo supplies a simulated activation readout and data-quality state. Changing the scenario or range leaves the experiment's attribution window and evidence intact. [Activation measurement](activation-experiment.md) · [Data-quality repository](../apps/api/app/services/metrics/repository.rb)

## API surface

All routes require a bearer token and access to the workspace identified by `X-Workspace-ID`. [Local authentication examples](rails-api-local.md#create-a-user-and-sign-in)

| Route                           | Response                               |
| ------------------------------- | -------------------------------------- |
| `GET /v1/growth/command-center` | Complete decision payload in `data` |
| `GET /v1/growth/funnel`         | Traceable funnel stages in `data` with scenario `meta` |
| `GET /v1/growth/cohorts`        | Activation and retention cohorts in `data` with scenario `meta` |
| `GET /v1/growth/opportunities`  | Ranked opportunity inputs in `data` with scenario `meta` |
| `GET /v1/growth/readouts`       | Recent experiment readouts in `data` and the current readout in `meta.current` |
| `GET /v1/growth/data-quality`   | Workspace measurement gate in `data` |
| `GET /v1/metric_contracts`      | All registered metric definitions in `data` |

The command center, funnel, cohort, opportunity, and readout endpoints accept these query parameters. The data-quality and metric-contract endpoints are workspace and registry checks respectively.

```text
scenario=new_creator|growing_creator|at_risk_creator
range=7d|30d|90d
```

Unknown nonblank scenarios and unsupported ranges return HTTP 422 with `invalid_growth_query`.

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

The recommended action opens capture setup at `/grow/new` for new creators, a draft at `/send/broadcasts/new` for growing creators, and `/grow/subscribers?view=inactive` for at-risk creators. The draft action uses send history to choose **Draft your first broadcast** or **Draft your next broadcast**. It uses **Draft a broadcast** until that history is available.

For QA, set the `state` query parameter to `empty`, `permission`, `loading`, `error`, or `stale` to preview the corresponding presentation. The **Demo simulation lab** exercises local retention reactivation and billing fixtures. API mode fetches authenticated Rails data in the browser. Demo mode uses the same service contract with browser-local fixtures. [Page route](../apps/web/app/%28app%29/dashboard/insights/page.tsx) · [Browser repositories](../apps/web/lib/services/browser.ts)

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

Playwright exercises navigation, filters, the simulation lab, Axe checks, and screenshots on desktop Chromium and emulated Pixel 7. [Verification and release gates](deployment-runbook.md)

## Coverage and original acceptance evidence

- API/demo fixture parity is asserted in both Rails and Vitest.
- API request specs cover full and focused endpoints, authorization inheritance, range scaling, traceability, data quality, readout linkage, and invalid filters.
- Component tests cover the full decision narrative, scenario changes, range recalculation, and stale-data warning.
- The production-demo smoke checks `/dashboard/insights` and the public entry.

The original slice passed 43 API examples and five focused web tests under `make growth-check`. Its full regression passed 102 Rails examples and 13 web tests. An authenticated local Docker response returned the `growing_creator`/`7d` scenario with 30 eligible units, a score of 0.84, a linked activation experiment, contract and readout, and `data_quality: ready`. [Current release evidence](deployment-runbook.md#local-release-evidence)
