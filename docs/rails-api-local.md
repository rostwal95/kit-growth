# Local Rails API examples

These examples exercise the Rails API with synthetic local records. Run the [full local stack](../README.md#quick-start) first, then use Bash from the repository root with `curl`, `jq`, and the pinned Ruby available through `mise`. Run the examples in order to keep the session and record IDs in the same shell. For a seeded journey that runs the main operations together, use `bash scripts/demo_flow.sh`.

Use the [endpoint reference](../design.md#8-api-surface-current) for routes, roles, and response contracts.

## Local service ports

| Service | Host port |
| --- | --- |
| Next.js | 3000 |
| Rails | 3001 |
| PostgreSQL | 5433 |
| Redis | 6380 |
| Cassandra | 9042 |
| Mailpit SMTP and inbox | 1025 and 8025 |

Sidekiq uses Redis and has no HTTP port. PostgreSQL and Redis use 5432 and 6379 within Compose. Use `POSTGRES_HOST_PORT` and `REDIS_HOST_PORT` to override the host bindings. [Docker Compose](../compose.yml)

## Request examples

### Health

`/health` returns HTTP 200 for both `ok` and `degraded`. Check `status` and the PostgreSQL, Redis, and Cassandra entries under `services` to see which dependencies passed.

```bash
api_base="${API_BASE:-http://127.0.0.1:3001/v1}"
curl -fsS "${api_base%/v1}/health" | jq '{status, services: (.services | map_values(.ok))}'
```

### Create a user and sign in

This block registers a fresh synthetic user and signs in. If you provide an existing `DEMO_EMAIL`, skip registration and sign in with the account’s original password. Keep the bearer token in the local shell.

```bash
API_BASE="${API_BASE:-http://127.0.0.1:3001/v1}"
demo_suffix=$(mise exec -- ruby -rsecurerandom -e 'puts SecureRandom.hex(4)')
DEMO_EMAIL="${DEMO_EMAIL:-dev-$demo_suffix@example.test}"
DEMO_PASSWORD="${DEMO_PASSWORD:-demo-local-password}"
credentials=$(jq -nc --arg email "$DEMO_EMAIL" --arg pass "$DEMO_PASSWORD" \
  '{email: $email, password: $pass, name: "Dev"}')

curl -fsS "$API_BASE/users" -H "Content-Type: application/json" -d "$credentials" >/dev/null

session=$(curl -fsS "$API_BASE/sessions" -H "Content-Type: application/json" -d "$credentials")
ACCESS_TOKEN=$(jq -er '.data.access_token' <<< "$session")
WORKSPACE_ID=$(jq -er '.data.workspaces[0].id' <<< "$session")
WORKSPACE_HANDLE=$(jq -er '.data.workspaces[0].handle' <<< "$session")

auth_headers=(-H "Authorization: Bearer $ACCESS_TOKEN")
workspace_headers=("${auth_headers[@]}" -H "X-Workspace-ID: $WORKSPACE_ID")
```

### Create a workspace

Signup provisions a default workspace. This optional block creates an additional workspace and switches the remaining examples to it.

```bash
workspace=$(curl -fsS "$API_BASE/workspaces" "${auth_headers[@]}" \
  -H "Content-Type: application/json" \
  -d "$(jq -nc --arg handle "kit-demo-$demo_suffix" '{name: "Kit Demo", handle: $handle}')")
WORKSPACE_ID=$(jq -er '.data.id' <<< "$workspace")
WORKSPACE_HANDLE=$(jq -er '.data.handle' <<< "$workspace")
workspace_headers=("${auth_headers[@]}" -H "X-Workspace-ID: $WORKSPACE_ID")
```

### Create and publish captures

```bash
LANDING_PAGE_ID=$(curl -fsS "$API_BASE/landing_pages" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"Launch page","status":"draft","document":{"type":"doc","content":[]}}' | jq -er '.data.id')

FORM_ID=$(curl -fsS "$API_BASE/forms" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"Newsletter form","display_mode":"inline","status":"draft","document":{"type":"doc","content":[]}}' | jq -er '.data.id')

curl -fsS -X POST "$API_BASE/landing_pages/$LANDING_PAGE_ID/publish" "${workspace_headers[@]}" | jq -er '.data.public_url'
curl -fsS -X POST "$API_BASE/forms/$FORM_ID/publish" "${workspace_headers[@]}" | jq -er '.data.public_url'
```

### Create, send, or schedule a broadcast

Use a local workspace owner or admin. This block adds one active synthetic contact and creates a draft. Mailpit receives local delivery.

```bash
SUBSCRIBER_ID=$(curl -fsS "$API_BASE/subscribers" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d "$(jq -nc --arg email "reader-$demo_suffix@example.test" '{email: $email, status: "active"}')" | jq -er '.data.id')

broadcast_payload='{"name":"Weekly update","subject":"Hello","document":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Thanks for reading."}]}]}}'
BROADCAST_ID=$(curl -fsS "$API_BASE/broadcasts" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" -d "$broadcast_payload" | jq -er '.id')
```

Choose all active subscribers, a workspace tag, or a workspace segment. Review to get the rendered email, recipient count, and revision. If the draft or eligible recipients change, review again. Use a fresh idempotency key for each approval and reuse it with the same request body when retrying.

```bash
audience='{"type":"all_active"}'
review_revision=$(curl -fsS "$API_BASE/broadcasts/$BROADCAST_ID/review" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" -d "$(jq -nc --argjson audience "$audience" '{audience: $audience}')" |
  jq -er '.data.revision')
send_key=$(mise exec -- ruby -rsecurerandom -e 'puts SecureRandom.uuid')
curl -fsS "$API_BASE/broadcasts/$BROADCAST_ID/send" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $send_key" \
  -d "$(jq -nc --argjson audience "$audience" --arg revision "$review_revision" '{audience: $audience, review_revision: $revision}')"
```

To schedule a separate draft, add a future ISO 8601 `scheduled_for` to the approval request. Rails saves the selected audience and reviewed content on acceptance. The worker checks subscriber consent and address just before delivery. The last command cancels the example schedule while it is still queued.

Delivery reports count SMTP acceptance per recipient, including acceptances from partially failed batches. A definitive connection failure can be retried. An unknown handoff is recorded as uncertain for review.

```bash
SCHEDULED_DRAFT_ID=$(curl -fsS "$API_BASE/broadcasts" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" -d "$broadcast_payload" | jq -er '.id')
review_revision=$(curl -fsS "$API_BASE/broadcasts/$SCHEDULED_DRAFT_ID/review" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" -d "$(jq -nc --argjson audience "$audience" '{audience: $audience}')" |
  jq -er '.data.revision')
scheduled_for=$(mise exec -- ruby -rtime -e 'puts (Time.now.utc + 3600).iso8601')
schedule_key=$(mise exec -- ruby -rsecurerandom -e 'puts SecureRandom.uuid')
curl -fsS "$API_BASE/broadcasts/$SCHEDULED_DRAFT_ID/send" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $schedule_key" \
  -d "$(jq -nc --argjson audience "$audience" --arg revision "$review_revision" --arg time "$scheduled_for" \
    '{audience: $audience, review_revision: $revision, scheduled_for: $time}')"
curl -fsS -X PATCH "$API_BASE/broadcasts/$SCHEDULED_DRAFT_ID" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" -d '{"status":"draft"}'
```

### Create a sequence

```bash
curl -fsS "$API_BASE/sequences" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"Welcome series","status":"draft","steps":[{"position":1,"subject":"Welcome","document":{"type":"doc","content":[]}}]}'
```

### Tags and segments

```bash
TAG_ID=$(curl -fsS "$API_BASE/tags" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"VIP"}' | jq -er '.data.id')
curl -fsS "$API_BASE/subscribers/$SUBSCRIBER_ID/tags" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" -d "$(jq -nc --arg id "$TAG_ID" '{tag_id: $id}')"

curl -fsS "$API_BASE/segments" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d "$(jq -nc --arg id "$TAG_ID" '{name: "VIP segment", rules: {op: "and", children: [{field: "tag", op: "in", value: [$id]}]}}')"
```

### Settings

```bash
curl -fsS -X PATCH "$API_BASE/settings" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"settings":{"seo":{"title":"Kit Demo","description":"Weekly updates."}}}'
```

### Integrations and webhooks

Owners and admins can connect a synthetic provider by name. Connection requests accept fixture parameters only. The webhook example stores an endpoint record with a reserved `example.test` URL for local inspection.

```bash
curl -fsS -X POST "$API_BASE/integrations/stripe/connect" "${workspace_headers[@]}"

curl -fsS "$API_BASE/webhook_endpoints" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"webhook_endpoint":{"url":"https://example.test/webhooks/kit","events":["subscriber.created","purchase.created"],"status":"active"}}' |
  jq -e '.data | {url, events, status}'
```

### Welcome Sequence Health

`GET /v1/welcome_sequence_health` returns a consistent workspace snapshot with the report, pending attempt, latest repair outcome, and a page of receipts. Use `next_receipt_cursor` as the next request’s `receipt_cursor`. Both methods require the PostgreSQL event adapter. `POST` commands require an owner or admin. A sample signup or approval requires the current `connection_id` and selected form and sequence. A repair approval also requires the original `repair_receipt_id`, the reviewed `evidence_digest`, and a request UUID. [Delivery contract](adr/0001-credential-free-integration-processing.md)

Set `repair_fixture_id` to `welcome-exhausted` to rehearse a persistent 429. Coverage remains at one of three in a fresh walkthrough. The block below exercises the default `welcome-recovery` fixture and reads `latest_repair_outcome.lookup_trace` for its simulated HTTP timeline.

Purchase-to-Tag Health uses `GET` and `POST /v1/purchase_to_tag_health` with the same snapshot and command schema. For this route, `forms` and `form_id` represent checkout products, and `sequences` and `sequence_id` represent buyer tags. `report.enrolled_count` counts eligible purchases with a confirmed tag. Purchase repair uses `tag-handoff` and requires approval for the original purchase receipt.

Add `include_operations=true` to either workflow's `GET` request for an operations summary across the current connection and selected monitor. A repair approval can include the browser-measured `review_duration_ms` as an integer from 0 through 86,400,000. Repeated approvals with the same request ID preserve the original duration.

Run in a fresh workspace to reproduce the sample counts. To exercise Purchase-to-Tag Health, set `WORKFLOW_ENDPOINT=purchase_to_tag_health` before running the block. The commands select the default fixture pair exposed by the API. Use the same request UUID and parameters if a command needs to be retried.

```bash
workflow_endpoint="${WORKFLOW_ENDPOINT:-welcome_sequence_health}"
workflow_url="$API_BASE/$workflow_endpoint"
repair_fixture=welcome-recovery
if [[ "$workflow_endpoint" == purchase_to_tag_health ]]; then
  repair_fixture=tag-handoff
fi

fixture_command() {
  curl -fsS "$workflow_url" "${workspace_headers[@]}" \
    -H "Content-Type: application/json" -d "$1"
}

wait_for_delivery() {
  local snapshot attempt
  for ((attempt = 0; attempt < 50; attempt++)); do
    snapshot=$(curl -fsS "$workflow_url?include_operations=true" "${workspace_headers[@]}") || return
    if jq -e '.data.pending_attempt_id == null' <<< "$snapshot" >/dev/null; then
      printf '%s\n' "$snapshot"
      return
    fi
    sleep 1
  done
  printf 'Timed out waiting for the local worker.\n' >&2
  return 1
}

monitor=$(fixture_command '{"command":"connect"}')
connection_id=$(jq -er '.data.connection_id' <<< "$monitor")
form_id=$(jq -er '.data.forms[0].id' <<< "$monitor")
sequence_id=$(jq -er '.data.sequences[0].id' <<< "$monitor")
pair=$(jq -nc --arg connection "$connection_id" --arg form "$form_id" --arg sequence "$sequence_id" \
  '{connection_id: $connection, form_id: $form, sequence_id: $sequence}')
fixture_command "$(jq -nc --argjson pair "$pair" '$pair + {command: "configure"}')" >/dev/null
baseline=$(wait_for_delivery)
jq -e '.data.report | [.enrolled_count, .eligible_count] == [1, 2]' <<< "$baseline"

signup_id=$(mise exec -- ruby -rsecurerandom -e 'puts SecureRandom.uuid')
signup=$(jq -nc --argjson pair "$pair" --arg id "$signup_id" '$pair + {command: "sample_signup", request_id: $id}')
fixture_command "$signup" >/dev/null
missed=$(wait_for_delivery)
jq -e '.data.report | [.enrolled_count, .eligible_count] == [1, 3]' <<< "$missed"
receipt_id=$(jq -er 'first(.data.receipts[] | select(.kind == "sample_signup" and .repairable)).id' <<< "$missed")

evidence_digest=$(jq -er '.evidence_digest' apps/web/lib/demo/maintenance/kitRateLimitRecordedRun.json)
approval_id=$(mise exec -- ruby -rsecurerandom -e 'puts SecureRandom.uuid')
approval=$(jq -nc --argjson pair "$pair" --arg id "$approval_id" --arg receipt "$receipt_id" \
  --arg digest "$evidence_digest" --arg fixture "$repair_fixture" \
  '$pair + {command: "approve_simulation", request_id: $id, repair_receipt_id: $receipt, evidence_digest: $digest, repair_fixture_id: $fixture}')
fixture_command "$approval" >/dev/null
repaired=$(wait_for_delivery)
jq -e '.data.report | [.enrolled_count, .eligible_count] == [2, 3]' <<< "$repaired"
jq -e '.data.operations.latest_alert.recovered_at != null' <<< "$repaired"
jq -e '.data | {lookup_trace: .latest_repair_outcome.lookup_trace, latest_alert: .operations.latest_alert}' <<< "$repaired"

repair_receipt_id=$(jq -er --arg receipt "$receipt_id" \
  'first(.data.receipts[] | select(.kind == "repair" and .parent_receipt_id == $receipt)).id' <<< "$repaired")
replay_id=$(mise exec -- ruby -rsecurerandom -e 'puts SecureRandom.uuid')
replay=$(jq -nc --arg connection "$connection_id" --arg receipt "$repair_receipt_id" --arg id "$replay_id" \
  '{command: "replay", connection_id: $connection, receipt_id: $receipt, request_id: $id}')
fixture_command "$replay" >/dev/null
replayed=$(wait_for_delivery)
jq -e --arg receipt "$repair_receipt_id" \
  'first(.data.receipts[] | select(.id == $receipt)).attempts[-1].duplicate_count == 2' <<< "$replayed"
```

Use `approve_simulation` without a repair receipt to approve the routing of future Welcome test signups. Reviewing a recorded miss always supplies the original receipt and evidence digest. The CLI example leaves review duration empty because it does not time a reviewer.

### Unsplash fixture search

```bash
curl -fsS "$API_BASE/unsplash/search?query=workspace&per_page=6" "${workspace_headers[@]}"
```

### Public API records

```bash
curl -fsS "$API_BASE/public/landing_pages/~$LANDING_PAGE_ID"
curl -fsS "$API_BASE/public/forms/$FORM_ID"
curl -fsS "$API_BASE/public/creator_profiles/$WORKSPACE_HANDLE"
```

The Next.js frontend reads these Rails records in API mode. Demo mode resolves published records from deterministic fixtures. The landing page and form must be published. Use the published `public_url` for new Rails landing page links. If a historical slug was shared across workspaces, re-share the canonical link.

Public records use structured settings and omit private workspace metadata. Opt-ins validate the capture’s configured fields and use server receipt time. Simultaneous first signups for the same normalized address converge on one subscriber and one submission per capture. The response includes a request receipt and capture ID.

Rails captures use confirmation by default. New addresses remain **Awaiting confirmation** until the recipient opens the emailed link and confirms. Explicit single opt-in settings apply to new contacts. A previously unsubscribed address requires fresh confirmation on every form. Bounced and complaint-suppressed addresses stay suppressed. Public submissions use a honeypot and a per-IP, per-capture limit of 20 attempts per minute. Confirmation mail is capped at three attempts per address every 24 hours across workspaces and spaced by five minutes per pending subscriber or capture.

The Rails mailer uses the capture’s enabled incentive subject, sanitized copy, and confirmation button. A reader who already subscribes can verify a new capture and receive its incentive. A verified confirmation applies selected published tags from that capture and records the proof. The redirect can show the landing page’s own thank-you blocks or open a published landing page from the same workspace. Local email arrives in Mailpit. Set `PUBLIC_API_ORIGIN` and `PUBLIC_WEB_ORIGIN` to the application’s public HTTPS origins in production. For proxied Rails, configure `TRUSTED_PROXY_CIDRS` for visitor-based throttling. [API and proxy configuration](deployment-runbook.md#private-rails-configuration)

The local mail fixtures require a workspace-admin bearer token and a sent recipient in that workspace. Signed broadcast open and click URLs queue observations and update workspace-scoped engagement timestamps. In private Rails, use `TRACKING_PIXEL_ENDPOINT` and `TRACKING_CLICK_ENDPOINT` to enable tracking. New unsubscribe links have no expiry and are bound to the original workspace and recipient address. Mailbox providers can use signed one-click POST when HTTPS and DKIM are configured. A SendGrid Event Webhook can process signed late bounces and complaints when its verification key is configured. [Mail configuration](deployment-runbook.md#private-rails-configuration)

### Query and ingest workspace events

```bash
event_id=$(mise exec -- ruby -rsecurerandom -e 'puts SecureRandom.uuid')
occurred_at=$(mise exec -- ruby -rtime -e 'puts Time.now.utc.iso8601')
curl -fsS "$API_BASE/events" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d "$(printf '{"event_id":"%s","event_type":"capture_created","occurred_at":"%s","content_type":"form","content_id":"%s"}' "$event_id" "$occurred_at" "$FORM_ID")"

curl -fsS "$API_BASE/events?day=${occurred_at%%T*}&event_type=capture_created&limit=25" "${workspace_headers[@]}"
```

The event POST returns HTTP 202 when queued. Repeat the GET after Sidekiq processes the job if the event is missing. Ingestion assigns the actor and source from the authenticated request. Protected public activity, delivery, and experiment events come from their server workflows. Global flag and experiment writes require a configured platform operator.

### Inspect the session and sign out

```bash
curl -fsS "$API_BASE/auth/current" "${auth_headers[@]}"
curl -fsS -X POST "$API_BASE/auth/logout" "${auth_headers[@]}"
unset ACCESS_TOKEN DEMO_PASSWORD session credentials auth_headers workspace_headers
```
