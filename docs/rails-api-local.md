# Local Rails API examples

These examples exercise the workspace-scoped API through synthetic local records. Run the [full local stack](../README.md#quick-start) first. Use Bash with `curl`, `jq`, and the pinned Ruby available through `mise`. For a seeded journey that runs the main operations together, use `bash scripts/demo_flow.sh` from the repository root.

Use the [endpoint reference](../design.md#8-api-surface-current) for routes, roles, and response contracts.

## Local service ports

| Service | Host port |
|---|---|
| Next.js | 3000 |
| Rails | 3001 |
| PostgreSQL | 5433 |
| Redis | 6380 |
| Cassandra | 9042 |
| Mailpit SMTP and inbox | 1025 and 8025 |

Sidekiq uses Redis and has no HTTP port. PostgreSQL and Redis use 5432 and 6379 within Compose. Use `POSTGRES_HOST_PORT` and `REDIS_HOST_PORT` to override the host bindings. [Docker Compose](../compose.yml)

## Request examples

### Health

```bash
curl -fsS http://127.0.0.1:3001/health
```

### Create a user and sign in

Run these examples in the same Bash shell. Create the synthetic user once, then sign in to refresh an expired session. The session response includes the bearer token and memberships for the user’s workspaces.

```bash
API_BASE="${API_BASE:-http://127.0.0.1:3001/v1}"
DEMO_EMAIL="${DEMO_EMAIL:-dev@example.test}"
credentials=$(mise exec -- ruby -rjson -e 'puts JSON.generate(email: ARGV[0], name: "Dev", password: ARGV[1])' \
  "$DEMO_EMAIL" "demo-local-password")

curl -fsS "$API_BASE/users" -H "Content-Type: application/json" -d "$credentials"

session=$(curl -fsS "$API_BASE/sessions" -H "Content-Type: application/json" -d "$credentials")
ACCESS_TOKEN=$(mise exec -- ruby -rjson -e 'print JSON.parse(STDIN.read).fetch("data").fetch("access_token")' <<< "$session")
WORKSPACE_ID=$(mise exec -- ruby -rjson -e 'print JSON.parse(STDIN.read).fetch("data").fetch("workspaces").first.fetch("id")' <<< "$session")
WORKSPACE_HANDLE=$(mise exec -- ruby -rjson -e 'print JSON.parse(STDIN.read).fetch("data").fetch("workspaces").first.fetch("handle")' <<< "$session")

auth_headers=(-H "Authorization: Bearer $ACCESS_TOKEN")
workspace_headers=("${auth_headers[@]}" -H "X-Workspace-ID: $WORKSPACE_ID")
```

### Create a workspace

Signup provisions a default workspace. To use an additional workspace, set `WORKSPACE_ID` and `WORKSPACE_HANDLE` from its response and recreate `workspace_headers`.

```bash
curl -fsS "$API_BASE/workspaces" "${auth_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"Kit Demo","handle":"kit-demo"}'
```

### Create and publish captures

```bash
curl -fsS "$API_BASE/landing_pages" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"Launch page","status":"draft","document":{"type":"doc","content":[]}}'

curl -fsS "$API_BASE/forms" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"Newsletter form","display_mode":"inline","status":"draft","document":{"type":"doc","content":[]}}'
```

Set `LANDING_PAGE_ID` and `FORM_ID` to the returned draft IDs. Publish to make the records available at their public URLs.

```bash
curl -fsS -X POST "$API_BASE/landing_pages/$LANDING_PAGE_ID/publish" "${workspace_headers[@]}"
curl -fsS -X POST "$API_BASE/forms/$FORM_ID/publish" "${workspace_headers[@]}"
```

### Create, send, or schedule a broadcast

```bash
curl -fsS "$API_BASE/broadcasts" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"Weekly update","subject":"Hello","document":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Thanks for reading."}]}]}}'
```

Use a draft ID as `BROADCAST_ID` and ensure the workspace has an active subscriber before approving. Choose all active subscribers, a workspace tag, or a workspace segment. Review to get the rendered email, recipient count, and revision. If the draft or eligible recipients change, review again. Use a fresh idempotency key for each approval and reuse it with the same request body when retrying.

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

To schedule a separate draft, use its ID as `SCHEDULED_DRAFT_ID` and add a future ISO 8601 `scheduled_for` to the approval request. Rails saves the selected audience and reviewed content on acceptance. The worker checks subscriber consent and address just before delivery. Use `PATCH /v1/broadcasts/:id` with `{"status":"draft"}` to cancel while the schedule is still queued.

Delivery reports count SMTP acceptance per recipient, including acceptances from partially failed batches. A definitive connection failure can be retried. An unknown handoff is recorded as uncertain for review.

```bash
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
```

### Create a sequence

```bash
curl -fsS "$API_BASE/sequences" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"Welcome series","status":"draft","steps":[{"position":1,"subject":"Welcome","document":{"type":"doc","content":[]}}]}'
```

### Tags and segments

```bash
curl -fsS "$API_BASE/tags" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"VIP"}'

curl -fsS "$API_BASE/segments" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"name":"VIP segment","rules":{"op":"and","children":[{"field":"tag","op":"in","value":["TAG_UUID"]}]}}'
```

### Settings

```bash
curl -fsS -X PATCH "$API_BASE/settings" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"settings":{"domain":{"customDomain":"demo.kit.local","verified":true},"seo":{"title":"Kit Demo","description":"Weekly updates."},"analytics":{"googleAnalyticsId":"G-DEMO123","facebookPixelId":"1234567890"}}}'
```

### Integrations and webhooks

Fixture connections accept a provider name and use synthetic data. The API rejects credential and metadata input. Older stored fixture credentials are excluded from API responses and require separate local data cleanup.

```bash
curl -fsS -X POST "$API_BASE/integrations/stripe/connect" "${workspace_headers[@]}"

curl -fsS "$API_BASE/webhook_endpoints" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" \
  -d '{"webhook_endpoint":{"url":"https://example.test/webhooks/kit","events":["subscriber.created","purchase.created"],"status":"active"}}'
```

### Welcome Sequence Health

`GET /v1/welcome_sequence_health` returns a consistent workspace snapshot with the report, pending attempt, latest repair outcome, and a page of receipts. Use `next_receipt_cursor` as the next request’s `receipt_cursor`. Both methods require the PostgreSQL event adapter. `POST` commands require an owner or admin. A sample signup or approval requires the current `connection_id` and selected form and sequence. A repair approval also requires the original `repair_receipt_id`, the reviewed `evidence_digest`, and a request UUID. [Delivery contract](adr/0001-credential-free-integration-processing.md)

Set `repair_fixture_id` to `welcome-exhausted` to rehearse a persistent 429. The default `welcome-recovery` fixture recovers after the documented wait. Inspect `latest_repair_outcome.lookup_trace` for the simulated HTTP attempt timeline.

Purchase-to-Tag Health uses `GET` and `POST /v1/purchase_to_tag_health` with the same snapshot and command schema. For this route, `forms` and `form_id` represent checkout products, and `sequences` and `sequence_id` represent buyer tags. `report.enrolled_count` counts eligible purchases with a confirmed tag. Purchase repair uses `tag-handoff` and requires approval for the original purchase receipt.

Add `include_operations=true` to either workflow's `GET` request for an operations summary across the current connection and selected monitor. A repair approval can include the browser-measured `review_duration_ms` as an integer from 0 through 86,400,000. Repeated approvals with the same request ID preserve the original duration.

```bash
curl -fsS "$API_BASE/welcome_sequence_health" "${workspace_headers[@]}"
curl -fsS "$API_BASE/welcome_sequence_health" "${workspace_headers[@]}" \
  -H "Content-Type: application/json" -d '{"command":"connect"}'
```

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

These Rails JSON endpoints back the frontend public routes in API mode. Demo mode resolves published records from deterministic fixtures. Use the published `public_url` for new Rails landing page links. If a historical slug was shared across workspaces, re-share the canonical link.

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

Event ingestion is asynchronous and assigns the actor and source from the authenticated request. Public activity, delivery, and experiment events come from their server workflows. Global flag and experiment writes require a configured platform operator.

### Inspect the session and sign out

```bash
curl -fsS "$API_BASE/auth/current" "${auth_headers[@]}"
curl -fsS -X POST "$API_BASE/auth/logout" "${auth_headers[@]}"
```
