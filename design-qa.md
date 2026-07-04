# Design QA — Kit Subscribers redesign

- Source visual truth: /Users/rostwal/.codex/generated_images/019f284c-b7c7-73a2-8076-129bcbbf305c/exec-c93a9624-8151-49b2-b8fe-670872eb2693.png
- Implementation URL: http://127.0.0.1:3100/grow/subscribers
- Implementation screenshot: unavailable; the in-app Browser rejected localhost access under the active enterprise network policy.
- Intended comparison viewport: 1440 × 1024
- Intended state: demo runtime, Subscribers, List tab, All subscribers, page 1, no selection or search query

## Full-view comparison evidence

The source visual was opened at its original resolution and used as the implementation target. The local route was started in demo mode and returned 200 text/html; charset=utf-8, but the Browser policy blocked opening the localhost implementation. A rendered implementation screenshot therefore could not be captured or placed beside the source image.

## Focused-region comparison evidence

Blocked for the same reason. The regions that still require visual comparison are:

- horizontal product navigation and demo disclosure;
- title, actions, tabs, and five-metric rhythm;
- table toolbar, column sizing, row density, statuses, and pagination;
- contextual subscriber rail and search field;
- 1440 × 1024 crop plus responsive tablet/mobile layouts.

## Findings

- [P1] Visual fidelity cannot be certified
  - Location: complete Subscribers screen.
  - Evidence: source visual is available, but no rendered implementation screenshot can be captured in the required Browser surface.
  - Impact: typography, spacing, color, control geometry, overflow, and responsive rendering cannot receive the required side-by-side QA.
  - Fix: open the local preview in an allowed Browser session, capture the 1440 × 1024 List state, place it beside the source visual, and run the comparison loop.

## Required fidelity surfaces

- Fonts and typography: implemented with a Libre Franklin body stack and Inter display stack; visual comparison blocked.
- Spacing and layout rhythm: implemented from the 1440 × 1024 source measurements; visual comparison blocked.
- Colors and visual tokens: implemented with warm white, soft black, restrained borders, and Kit blue #44B1FF; visual comparison blocked.
- Image quality and asset fidelity: the target contains no content imagery; the account identity uses the existing product avatar treatment. Visual comparison blocked.
- Copy and content: target title, description, tabs, summary labels, actions, table labels, and right-rail labels are present; rendered comparison blocked.

## Automated and runtime evidence

- Focused component tests: passed.
- Full Vitest suite: 19 files, 37 tests passed.
- TypeScript/Next route type generation: passed.
- ESLint: passed with repository-existing warnings and no errors; changed-file lint passed cleanly.
- Next.js production build: passed; /grow/subscribers included in the route output.
- Local demo HTTP smoke check: passed with status 200.
- External network dependency: none added.

## Patches made since the previous QA pass

- Replaced the demo-only shortcut navigation with the shared Kit category shell.
- Restyled global tokens, typography, inputs, buttons, account, notifications, and demo disclosure.
- Rebuilt Subscribers as a management-first List view with summary metrics and contextual right rail.
- Added working tabs, search, status and engagement filters, sort, density toggle, selection, pagination, row actions, bulk actions, add/import dialogs, local collection creation, loading, empty, and error states.
- Added component tests for navigation, loading, search, tab filters, creation, and error recovery.

## Implementation checklist

- [x] Preserve API and browser-demo service contracts.
- [x] Keep demo communications fake and browser-local.
- [x] Pass unit, type, lint, build, and HTTP smoke checks.
- [ ] Capture the rendered implementation in the approved Browser.
- [ ] Complete full-view and focused side-by-side comparisons.
- [ ] Fix any P0/P1/P2 visual findings before final design handoff.

## Follow-up polish

No P3 polish is classified until the required rendered comparison is available.

final result: blocked
