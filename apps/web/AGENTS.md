# Web application agent guide

## Scope

These instructions apply under `apps/web`.

## Architecture

- Keep product components runtime-agnostic.
- Put runtime selection in service factories and provider adapters.
- `demo` mode uses versioned browser-local fixtures and same-origin assets.
- Never read browser storage during server rendering.
- Use a stable loading boundary before hydrating demo state.
- Parse untrusted API/fixture data at the boundary; prefer `unknown` plus schemas over `any`.

## UX rules

- Build on existing Radix/shadcn primitives.
- Use semantic theme tokens; do not add feature-level raw colors.
- Provide loading, empty, error, permission, success, and demo states.
- Preserve keyboard access, visible focus, reduced motion, and mobile behavior.
- Label fake communications and browser-local persistence clearly.
- Do not update visual baselines without reviewing the rendered difference.

## Commands

```bash
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

Use the root Make targets for API/demo E2E, accessibility, visual, and production-demo smoke checks.

## Tests

- Unit-test repository and reducer behavior.
- Component-test meaningful UI states.
- Contract-test API and demo adapters against shared expectations.
- E2E-test both runtime modes when shared UI changes.
- Block unexpected external requests in demo tests.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
