# Rails API agent guide

## Scope

These instructions apply under `apps/api`.

## Architecture

- Controllers validate/authorize and delegate domain behavior to services.
- Every workspace-scoped request must prove current-user membership.
- Keep JSON success and error envelopes consistent.
- Events are immutable and idempotent by stable event ID.
- Rollups are atomic, derived, and rebuildable.
- Dashboard/readout code uses metric repositories, not raw event models.
- Sidekiq jobs must be retry-safe.
- External providers default to fixture/local adapters.

## Commands

```bash
bundle install
bundle exec rubocop
bundle exec brakeman --no-pager
bundle exec bundle-audit check --update
bundle exec rspec
```

Use the root Make targets for service health, full-stack smoke, and E2E verification.

## Tests

- Request specs for authorization and response contracts.
- Service specs for metrics, assignment, flags, and provider adapters.
- Job specs for retry and idempotency behavior.
- Contract tests for Postgres/Cassandra event parity.
- Fixture tests must run with outbound networking unavailable.

## Database changes

- Add constraints and indexes that enforce domain invariants.
- Consider concurrent traffic, retry behavior, rollback, and existing rows.
- Keep migrations separate from unrelated UI work.
