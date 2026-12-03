# Vercel deployment runbook

Vercel hosts the credential-free Next.js demo in `apps/web`. Rails, Sidekiq, PostgreSQL, and Mailpit run locally. This runbook tracks local verification, protected staging, and production separately.

## Release status

On December 3, 2026, the existing public demo passed the read-only route and security header smoke. It served the previous 2560 × 1440 poster, and `/__release_sha.txt` returned HTTP 404. The current local candidate includes the original 960 × 720 Sunday Dispatch workspace preview and a release marker. Protected staging and promotion are pending. [Public demo](https://kit-growth.vercel.app)

## One-time setup

1. Link the Vercel project with `apps/web` as the root directory and Node.js 24 as its runtime.
2. Disable automatic Git deployments, automatic System Environment Variables, and project OIDC. Keep preview and production project variables limited to `APP_RUNTIME=demo`, `NEXT_PUBLIC_APP_RUNTIME=demo`, and `NEXT_PUBLIC_EXTERNAL_EGRESS=disabled`. Unlink team environment variables.
3. Enable Deployment Protection for preview and staged production URLs. Keep the public production alias reachable without a credential.
4. Configure `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, and `VERCEL_AUTOMATION_BYPASS_SECRET` in the matching GitHub `preview` and `production` environments. Use the environment approval gates and protect `main`. Inspect secret names in GitHub without revealing values.

Keep the legacy GitHub preview workflow disabled while `main` still contains the credential-bearing PR build. The first rollout uses credential-free PR verification. After the hardened workflow and publisher land on `main`, enable protected previews for later internal PRs. The new preview workflow gets its workflow definition and publisher from the trusted base revision. Use the new production workflow once the reviewed commit has passed CI on `main`. [GitHub guidance on the base-branch workflow](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target)

## Local release proof

Run from the repository root. Leave port 3100 free for the production demo smoke. The default API browser tests use `http://127.0.0.1:3201` as the web origin.

A cold build fetches packages from npm and font files from Google Fonts. The packaged demo serves its fonts from its own origin.

```bash
make bootstrap
(cd apps/web && mise exec -- npx playwright install chromium)
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3201 make up-d
make check
make e2e-demo
make e2e-api
make smoke-production-demo
make performance
make validate-actions
mise exec -- ruby scripts/record_kit_repair.rb --verify /tmp/kit-repair-evidence.json
```

## Preview flow

The preview workflow verifies internal PRs targeting `main` in a job with no deployment credentials. It builds from local Vercel settings and uploads an archive of the prebuilt output. A fresh runner uses the trusted base revision’s publisher and verifies the protected deployment’s direct HTTP responses, security headers, poster bytes, and candidate SHA.

The publisher checks the project settings, environment variable metadata, and linked team variables before calling Vercel. It supplies the three demo flags itself. Deployment credentials are scoped to publishing, and the protection bypass credential is scoped to hosted checks. [Vercel project variables](https://vercel.com/docs/rest-api/projects/retrieve-the-environment-variables-of-a-project-by-id-or-name) · [Vercel shared variables](https://vercel.com/docs/rest-api/environment/lists-all-shared-environment-variables-for-a-team)

To repeat the preview checks, set `PREVIEW_URL` to the immutable deployment URL and `CANDIDATE_SHA` to its full commit SHA. Load `VERCEL_AUTOMATION_BYPASS_SECRET` into the local environment through the configured credential store. The shell and Playwright exchange it for a cookie scoped to the deployment. Playwright clears the bypass secret before browser workers start, disables traces, and removes the cookie file afterward.

```bash
bash scripts/smoke_vercel_deployment.sh "$PREVIEW_URL" apps/web/public/onboarding/video-preview.png "$CANDIDATE_SHA"
(cd apps/web && E2E_RUNTIME=demo E2E_BASE_URL="$PREVIEW_URL" mise exec -- npm run test:e2e)
```

## Production flow

1. Check which immutable deployment and commit serve the public alias. Record them as the rollback target.
2. Start from successful CI for the exact current `main` commit. The production workflow starts on CI success for a push to `main` and can also be dispatched on `main`.
3. Let the workflow build the credential-free artifact, upload with the public alias unchanged, smoke the protected deployment, and run the staged browser suite. It preserves the staged Chromium report for 14 days.
4. The workflow rechecks the current commit and CI before promoting the verified deployment. Its final step compares the public alias, poster, and marker against the exact candidate.

```bash
bash scripts/smoke_public_demo.sh https://kit-growth.vercel.app apps/web/public/onboarding/video-preview.png "$CANDIDATE_SHA"
```

### Rollback

A failed pre-promotion check leaves the existing public alias in place. If a post-promotion check fails, use Vercel Instant Rollback to restore the previously recorded deployment. Confirm the public routes and security headers, compare the raw poster with the restored deployment's asset, and verify its SHA if that deployment has a release marker. [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)

### Record the demo

Record after the promoted alias passes the exact SHA and poster checks. Use a fresh browser context with no authentication or prior demo state. Open the public entry and follow the 90-second recording outline for the synthetic Sunday Dispatch workspace. [Recording outline](kit-rate-limit-maintenance.md#record-the-demo)

## Visual audit gate

- Check the entry, dashboard, Growth Command Center, Apps, signup, and onboarding on desktop and mobile. Inspect the raw poster, both places that use it, and the template cards. Verify keyboard focus, Axe, and same-origin requests.
- In Welcome Sequence Health, exercise the missed signup, decline, approval, replay, reload, pause, and disconnect. The persistent fixture returns 429 at simulated seconds 0, 60, and 180 and leaves enrollment at one of three. Recovery returns HTTP 200 at 60 seconds and moves the same cohort to two of three. Replay suppresses both duplicate events.
- In Purchase-to-Tag Health, start and inspect a separate monitor. The missed purchase leaves coverage at one of three. Approved recovery returns 429, 429, 200 at simulated seconds 0, 60, and 180 and moves coverage to two of three. Repeat replay suppresses both duplicates. The Welcome report keeps its own cohort.
- In Apps Operations, verify that a missed sample opens only its workflow’s alert. Confirm that the persistent failure keeps it open and that recovery clears it. Reload and replay to confirm the recorded recovery and human review times stay stable. Compare measured queue age in Rails with **No worker queue** in the browser demo.
- Confirm the Apps evidence shows Ruby 4.0.10 and **18.2 sec** for the December 3 rehearsal. The recording describes the observed failure-to-fix interval. Approval measures a visitor’s review time separately. [Repair evidence contract](kit-rate-limit-maintenance.md)

## Private Rails configuration

Rails confirmation and incentive mail use Mailpit locally. Configure `PUBLIC_API_ORIGIN` and `PUBLIC_WEB_ORIGIN` with the public HTTPS origins outside local development. The web origin constrains thank-you redirects to published pages in the same workspace. Keep confirmation and unsubscribe endpoints available for previously sent mail.

For a proxied API, set `TRUSTED_PROXY_CIDRS` to the real ingress addresses and trusted hops. Restrict direct origin access and have the ingress construct `X-Forwarded-For` from the verified visitor address. Check separate rate-limit buckets for two actual visitors. When the list is empty, Rails uses the direct peer address. [Rails remote IP handling](https://api.rubyonrails.org/classes/ActionDispatch/RemoteIp.html) · [Cloudflare visitor headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/)

Provide `BROADCAST_POSTAL_ADDRESS`, the HTTPS `BROADCAST_UNSUBSCRIBE_URL` ending in `/v1/unsubscribe`, and the sender on the API and worker. Enable `BROADCAST_DKIM_ONE_CLICK_SIGNED` after confirming the SMTP provider signs both unsubscribe headers with DKIM. Use a previously sent message to exercise one-click and browser unsubscribe. [RFC 8058](https://www.rfc-editor.org/rfc/rfc8058.html)

Set `TRACKING_CLICK_ENDPOINT` to the trusted HTTPS `/v1/broadcast_click` URL to enable click tracking outside development and test. Unset it to send future mail with direct links. Keep the endpoint for links in earlier broadcasts. Redirects use the approved destination and a recipient-bound signature.

For an authorized SendGrid rollout, set `SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY` on Rails and configure delivery to `/v1/webhooks/sendgrid`. Verify signed bounce and complaint delivery for a synthetic recipient. Clearing the key disables new ingress. Keep Sidekiq running to finish accepted jobs. [SendGrid Event Webhook security](https://www.twilio.com/docs/sendgrid/for-developers/tracking-events/getting-started-event-webhook-security-features)

Apply migrations before restarting Rails and Sidekiq. CI compares a blank PostgreSQL migration replay against the checked-in schema. Use a fresh database and set `SCHEMA` to a path that does not yet exist to regenerate it. Pause affected monitors and drain scheduled broadcasts before a worker rollback. Keep the monitor and receipt history. A worker rollback must support the persisted workflow and fixture plan, or use its matching database snapshot.

## Local integration load check

Run the burst with Rails and Sidekiq active. It creates a synthetic workspace, records the delivery and replay outcomes, then cleans up the workspace.

```bash
docker compose exec -T api bundle exec rails runner script/welcome_sequence_health_burst.rb
```

## Local release evidence

| Gate | Latest local verification |
| --- | --- |
| Application checks | 64 web tests and 267 Rails examples passed on December 3, 2026. |
| Browser | 148 demo cases and 20 API cases across desktop and mobile Chromium, including keyboard navigation, Axe, same-origin behavior, and the published thank-you view. |
| PostgreSQL | All 38 migrations replayed from a blank database and reproduced the schema byte for byte. Concurrent registration, magic-link, and capture requests passed. |
| Repair | Ruby 4.0.10 reproduced three baseline failures and three passing candidate cases with default and customized Git diff settings. Evidence digest `bc9d9a0c0566` identifies the reviewed record. |
| Production build | 2,781,281 JavaScript bytes across 59 routes. |
| Local demo smoke | The production server returned direct HTTP 200 for the checked routes and served a byte-identical workspace preview. Browser tests inspected the hydrated Subscribers view. |
| Vercel assembly | Vercel CLI 54.20.1 packaged the verified Next.js output as Build Output API v3. Functions target Node.js 24 and the packaged poster matches the 960 × 720 source byte for byte. |
| Sidekiq burst | 24 of 24 deliveries processed with zero failures, 175 ms p95 queue age, and 11 ms p95 processing time. Replay suppressed two duplicates and preserved all 48 original rows. |
| Local mail | A Mailpit walkthrough verified incentive delivery, a scanner-safe confirmation GET, the post-confirmation tag and thank-you destination, and a tracked click that kept the approved destination. Synthetic tests covered SMTP behavior and signed SendGrid feedback. |

The local assembly used the verified Next.js output after the isolated Vercel compile encountered a local compiler socket restriction. The hosted workflow performs a fresh compile before assembling its artifact.

The July 4, 2026 bootstrap hotfix separated demo record migration from the IndexedDB database version. Older open tabs can retain their connection while the demo initializes. A deterministic memory fallback and navigation watchdog cover unavailable storage. The current tests retain both regressions.
