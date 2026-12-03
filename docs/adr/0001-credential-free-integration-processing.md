# Use the existing event store for sample integration evidence

**Status** Accepted

## Decision

Welcome Sequence Health and Purchase-to-Tag Health use synthetic deliveries in both runtimes. The public demo verifies its browser-generated fixture batches and keeps separate monitoring state per workflow inside the browser. Rails scopes monitors by workspace and workflow, persists fixture deliveries, and verifies timestamped signatures on locally generated batches during shared Sidekiq processing. Workspace members can read the monitor. Owners and admins can issue commands in their workspace.

PostgreSQL is the supported Rails store for this integration. Its transactions let event ingestion and receipt state advance together. Provider event IDs map to stable event IDs for each connection, and the first observation keeps its monitored-pair attribution across redeliveries. The HTTP response exposes the derived report and redacted receipt and attempt summaries. Fixture bodies stay in storage. The existing event store supplies the enrollment metric. [Enrollment metric contract](../../apps/api/config/metric_contracts/integrations.welcome_sequence_enrolled_24h.yml)

## Receipt and attempt lifecycle

The receipt owns the original synthetic body bytes, fixture version, and SHA-256. Each dispatch or replay has its own attempt row. Rails commits the receipt and pending attempt before asking Sidekiq to enqueue it. A timer owned by the Sidekiq process scans pending PostgreSQL work on startup and every five seconds, including work left behind by an interrupted enqueue. A short dispatch lease limits duplicate jobs. Processing holds the monitor lock and commits events and attempt results together. After 45 seconds a still-queued attempt appears failed and can be replayed. Its original job cannot overwrite a completed or timed-out attempt.

The snapshot uses the same monitor lock as processing, so a terminal attempt and its resulting report are observed together. Delivery pages use a receipt cursor. The pending attempt and latest repair outcome are independent of the selected history page. Sample and approval requests bind to the current connection ID to prevent applying an old review after reconnecting.

## Review and replay

A targeted repair records the authenticated reviewer, review timestamp, digest of the full reviewed record, and original signup receipt. Initial approval verifies the current monitor and pins the original opt-in and the selected lookup scenario. The worker advances a virtual clock with the adapter’s retry policy. It derives an enrollment for the original subscriber and sequence after a validated response. A persistent rate limit retains only the original opt-in. The resulting delivery bytes, redacted trace, and before and after counts commit with the events. Repeated replay reuses those delivery bytes and deduplicates by provider event ID. In demo mode the same fixture contract, attempt history, and outcome stay in the browser. Older repair receipts retain their original replay behavior. [Repair walkthrough and evidence checks](../kit-rate-limit-maintenance.md)

Purchase-to-Tag Health uses the same steps with a verified `tag-handoff` fixture, a selected sample product and buyer tag, and an original synthetic order. The local connector binds the returned acknowledgement to the order and buyer. The order ID in this correlation comes from the simulated checkout. Raw events supply the per-order coverage report. The shared receipt and attempt records preserve retry evidence and replay. [Purchase metric contract](../../apps/api/config/metric_contracts/integrations.purchase_tagged_24h.yml) · [Kit tagging API](https://developers.kit.com/api-reference/tags/tag-a-subscriber)

## Operational consequences

The optional operations report derives sample alerts from original delivery attempts and successful reviewed repair attempts. It uses their first processed timestamps so replay preserves recovery history. New repair receipts can retain a browser-measured approval duration. Older receipts have nullable review timing. Delivery success and Rails queue p95 use the recorded attempts across the current connection. [Operations walkthrough](../../README.md#apps-operations-dashboard)

The public demo needs no Rails instance, developer token, model credentials, or email service. A private live connector would require a separate decision about OAuth scopes, signature secrets, delivery endpoints, and reconciliation. A paused monitor stops fixture processing and can be resumed or disconnected without affecting other integrations.
