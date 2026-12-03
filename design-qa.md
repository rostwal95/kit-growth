# Design QA

The reviewer walkthrough and Subscribers have separate checks. Current build and accessibility results are recorded with the release evidence. [Deployment runbook](docs/deployment-runbook.md#local-release-evidence)

## Reviewer walkthrough

Review the [90-second walkthrough](README.md#90-second-reviewer-walkthrough) in a fresh browser session. The desktop audit used a 1440 px viewport. The mobile audit used 393 px for setup and repair review.

| Step | Checked behavior |
| --- | --- |
| 1. Entry | The opening copy names the missed enrollment and buyer-tag workflows. The walkthrough link leads directly to setup. |
| 2. Setup | The sample connection and default monitor are labelled. Setup fits the mobile width. |
| 3. Missed signup | The report shows one of three eligible opt-ins enrolled and displays pending opt-ins separately. |
| 4. Review | Focus moves to the proposed patch. The summary and approval are visible with the source diff collapsed on mobile. The source diff and evidence are keyboard-expandable. |
| 5. Recovery | Approval links to the result. Coverage rises to two of three and the trace shows HTTP 429 followed by 200 on the simulated clock. |
| 6. Operations | Recovered handoffs show **Cleared** independently. Delivery processing and creator outcomes have separate labels. Rails reports worker queue age when samples exist. The browser demo shows **No worker queue**. |
| 7. Purchase-to-Tag | The same repair interface recovers an independent purchase without affecting Welcome. |
| 8. Signup preview | Signup displays the original Sunday Dispatch workspace capture. The raw hosted asset is verified separately during promotion. |

The visual check covers the captured states, responsive layout, and visible focus. Browser tests cover keyboard interactions, Axe checks, and the Operations alert lifecycle through refresh and replay. The README capture shows both workflows after recovery in one synthetic browser run. [Repair browser test](apps/web/e2e/maintenance-drill.spec.ts) · [Operations browser test](apps/web/e2e/apps-operations.spec.ts) · [Screenshots](README.md#screenshots) · [Recording outline](docs/kit-rate-limit-maintenance.md#record-the-demo)

## Subscribers

The Subscribers page uses the shared product shell and a list-first workflow.

### Review the current candidate

Start the [browser demo](README.md#credential-free-demo-runtime) and open [Subscribers](http://127.0.0.1:3100/grow/subscribers). Use the **List** tab, **All subscribers**, and the first page with search and selection cleared.

- At 1440 × 1024, check navigation, page actions, summary metrics, table density, filters, pagination, and the subscriber detail rail.
- At tablet and mobile widths, check stacking, overflow, readable statuses, and usable row and bulk actions.
- Tab through search, filters, selection, and the row menu. Check that focus returns to the trigger when a menu or dialog closes.
- Try an empty search and a subscriber mutation. Check the empty state, progress feedback, and whether the list refreshes correctly.

Use the current product and design system for visual comparisons. [Design system](design.md#2-ux-design-system-consistency-rules)

### Recorded coverage

The demo browser tests cover opening and updating subscribers, rendering the list and detail routes, and checking accessibility on core surfaces. Use the deployment runbook for current release results. [Demo browser test](apps/web/e2e/demo.spec.ts) · [Route smoke test](apps/web/e2e/demo-routes.spec.ts) · [Local release evidence](docs/deployment-runbook.md#local-release-evidence)

```bash
make e2e-demo
make a11y
make visual
```
