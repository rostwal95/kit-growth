# Use the existing event store for sample integration evidence

**Status** Accepted

## Decision

Welcome Sequence Health and Purchase-to-Tag Health use synthetic deliveries in both runtimes. The public demo signs and verifies its own batches with a fixture-only browser key and keeps separate monitoring state per workflow. Rails scopes monitors by workspace and workflow. Its Sidekiq worker signs and verifies locally generated batches using a connection-derived key and a five-minute timestamp tolerance. Workspace members can read the monitor. Owners and admins can issue commands in their workspace. [Workflow manifest](../../apps/api/app/services/welcome_sequence_health/manifest.rb) · [Signature implementation](../../apps/api/app/services/welcome_sequence_health/signature.rb)

PostgreSQL is the supported Rails store for both workflows. Its transactions let event ingestion and receipt state advance together. The workflow and connection namespace each provider event UUID, so a redelivery keeps the same event ID and its first monitored-pair attribution. The HTTP response exposes the derived report and redacted receipt and attempt summaries. Fixture bodies stay in storage. The existing event store supplies both reports. Each subscriber or order enters the denominator once its earliest qualifying observation has aged 24 hours. The report uses event occurrence timestamps for acknowledgement within that window, even when deliveries arrive out of order. [Enrollment metric contract](../../apps/api/config/metric_contracts/integrations.welcome_sequence_enrolled_24h.yml) · [Purchase metric contract](../../apps/api/config/metric_contracts/integrations.purchase_tagged_24h.yml)

## Receipt and attempt lifecycle

The receipt owns the original synthetic body bytes, fixture version, and SHA-256. Each logical delivery or replay has its own attempt row. Dispatch retries for an interrupted enqueue reuse that attempt. Rails commits the receipt and pending attempt before asking Sidekiq to enqueue it. A timer owned by the Sidekiq process scans PostgreSQL on startup and every five seconds. The 12-second dispatch lease limits repeat enqueues across workers, including recovery after Redis connection or pool failures. Processing holds the monitor lock and commits events and attempt results together. After 45 seconds a still-queued attempt appears failed and can be replayed. Late jobs check the attempt and connection before they write. [Dispatcher](../../apps/api/app/services/welcome_sequence_health/dispatch_pending.rb) · [Worker](../../apps/api/app/jobs/welcome_sequence_fixture_job.rb)

```mermaid
sequenceDiagram
    actor Owner as Workspace owner or admin
    participant API as Rails API
    participant DB as PostgreSQL
    participant Worker as Redis and Sidekiq
    Owner->>API: Submit a fixture-producing command
    API->>DB: Commit receipt and queued attempt
    API->>Worker: Request enqueue after commit
    API-->>Owner: Workspace snapshot
    Note over DB,Worker: Recovery scan picks up eligible pending attempts
    Worker->>DB: Lock monitor and verify the active connection
    Worker->>DB: Commit events and terminal attempt together
    Owner->>API: Poll the workspace snapshot
    API->>DB: Read report and receipts under a shared monitor lock
    API-->>Owner: Redacted trace and derived outcome
```

The snapshot uses the same monitor lock as processing, so a terminal attempt and its resulting report are observed together. Delivery pages use a receipt cursor and return up to 20 receipts and 10 recent attempts per receipt. The connection's newest pending attempt and the selected pair's latest repair outcome are independent of the history page. Sample and approval requests bind to the current connection ID to prevent applying an old review after reconnecting. [Local API walkthrough](../rails-api-local.md#welcome-sequence-health)

## Review and replay

A targeted repair records the authenticated reviewer, review timestamp, digest of the full reviewed record, and original signup receipt. Initial approval verifies the current monitor and pins the original opt-in and selected lookup scenario. The worker advances a virtual HTTP retry clock with the adapter’s retry policy. A validated response can add an enrollment for the original subscriber and selected sequence. A persistent rate limit leaves only the original opt-in. The resulting delivery bytes, redacted trace, and before and after counts commit with the events. Once the worker resolves the fixture, replays use those bytes and deduplicate by provider event ID. Repeating a request UUID keeps the same review or replay attempt. In demo mode the same fixture contract, attempt history, and outcome stay in the browser. Older repair receipts retain their original replay behavior. [Repair walkthrough and evidence checks](../kit-rate-limit-maintenance.md)

Purchase-to-Tag Health uses the same steps with a verified `tag-handoff` fixture, a selected sample product and buyer tag, and an original synthetic order. The local connector binds the returned acknowledgement to the order and buyer. The order ID in this correlation comes from the simulated checkout. Raw events supply the per-order coverage report. The shared receipt and attempt records preserve retry evidence and replay. [Purchase metric contract](../../apps/api/config/metric_contracts/integrations.purchase_tagged_24h.yml) · [Kit tagging API](https://developers.kit.com/api-reference/tags/tag-a-subscriber)

## Operational consequences

Operations is opt-in on the API snapshot. Delivery success uses terminal processed and failed attempts for the current connection. Rails queue p95 uses attempts with a recorded queue age. A processed attempt can still surface a missed handoff. Sample alerts and recovery time use the first processed miss and first successful repair for the selected pair, so replay preserves recovery history. New repair receipts can retain a browser-measured approval duration. Review medians use receipts with timing, including reviews of a persistent failure. Older receipts can have empty review timing. [Operations implementation](../../apps/api/app/services/welcome_sequence_health/operations_report.rb) · [Operations walkthrough](../../README.md#apps-operations-dashboard)

The public demo runs entirely with browser fixtures. A private live connector needs a separate decision about OAuth scopes, signature secrets, delivery endpoints, and reconciliation. A paused monitor retains its connection and report. A queued job that encounters a paused, expired, or disconnected monitor fails with `connection_inactive`. Resume a paused connection or reconnect an expired connection, then replay the failed attempt to retry. Reconnecting after disconnect starts a fresh connection and visible delivery history for that workflow.
