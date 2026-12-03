# Kit rate-limit repair rehearsal

## Run the walkthrough

Open **Automate → Apps → Welcome Sequence Health** in either local runtime. In API mode, sign in as a workspace owner or admin. [Local setup](../README.md#quick-start)

1. Select **Connect sample account**, choose **Sunday Dispatch Signup** and **New reader welcome**, and start monitoring. The baseline shows one of two eligible opt-ins enrolled.
2. Select **Simulate test signup** to create a missed enrollment. The report moves to one of three eligible opt-ins enrolled.
3. Open **Review repair for this signup**. Read the patch summary, open **View source diff**, and expand **Independent evaluation evidence** to see the welcome lookup and tag-to-automation cases. **Decline patch** leaves the original report intact.
4. To verify exhaustion, choose **Persistent rate limit** and approve replay. The trace shows three HTTP 429 responses at 0, 60, and 180 simulated seconds. The report stays at one of three.
5. Open the review again for the same signup and approve **Recovery after rate limit**. When processing completes, **Review approved** offers **View replay result**. HTTP 200 at 60 simulated seconds allows the adapter to record the missing enrollment. The report moves to two of three.
6. Reload and open **Delivery history**. The receipt retains the HTTP trace, reviewer, approval time, evidence digest, and before and after counts. **Replay repaired enrollment delivery** records another attempt, skips two duplicate events, and preserves the enrollment rate.

Kit v4 returns a plain-text `429` and omits `Retry-After`. The adapter parses the raw status, headers, and body before JSON handling. The local transport's virtual clock advances by the policy's bounded waits. A response that becomes available at 60 seconds only succeeds once the policy advances the clock that far. The committed baseline exhausts its premature attempts. Both runtimes use synthetic inputs. [Kit API rate limits](https://developers.kit.com/api-reference/rate-limits)

## Verify the evidence

Run the independent evaluation from the repository root with the pinned Ruby and the Git history available. The verifier reads the baseline adapter from its committed revision.

```sh
mise exec -- ruby scripts/evaluate_kit_rate_limit.rb
mise exec -- ruby scripts/record_kit_repair.rb --verify /tmp/kit-repair-evidence.json
```

The first command evaluates the candidate. The verifier runs the committed baseline and current candidate with the same parser, manifest, and evaluator. It checks the recorded results, patch, and source and fixture hashes and includes the reviewed record with the independent results. The verifier fixes the Git diff format so a contributor’s display preferences cannot invalidate the recorded patch. CI attaches the evidence with the candidate commit and run ID. The Apps rehearsal displays the recorded results and measures the visitor’s review time. Approving a replay binds the receipt to the digest of the reviewed record and current connection.

The manifest covers a transient welcome lookup rate limit, a persistent welcome lookup rate limit, and a tag-to-automation handoff. The **Purchase-to-Tag Health** Apps workflow runs the already verified tag fixture during repair approval. Connect the sample checkout, monitor a product and tag, and simulate a purchase. Approval uses the same parser and review panel. The fixture verifies subscriber and tag identifiers and supplies the order-correlated acknowledgement only after HTTP 200 at 180 simulated seconds. Coverage moves from one of three eligible purchases to two of three. The fixture is synthetic. Kit’s documented tagging API returns HTTP 200 when the subscriber already has the tag. [Purchase walkthrough](../README.md#purchase-to-tag-health-walkthrough) · [Kit tagging API](https://developers.kit.com/api-reference/tags/tag-a-subscriber)

The December 3 Ruby 4.0.10 rehearsal measured **18.2 seconds** from the first confirmed baseline failure to the first confirmed candidate pass. All three wire cases failed on the baseline and passed after the repair. Both evaluations were run in a temporary directory against the same fixture manifest. The candidate sources and proposed diff match the repository. The Apps panel reads the observed start and finish from the record. A separate timer measures each reviewer’s approval time.

## Record a new repair

Use the [Kit adapter sources](../apps/api/app/services/kit_api) to reconstruct the baseline in a temporary directory. Restore `error.rb` and `retry_policy.rb` from the baseline revision and copy the current `response_parser.rb` there. Run `mise exec -- ruby scripts/evaluate_kit_rate_limit.rb "$ADAPTER_DIR"` before and after the repair. Save each JSON result and capture the UTC timestamp immediately after the corresponding failure or pass. Keep the shared working files intact during the rehearsal.

Pass the local observation JSON to `mise exec -- ruby scripts/record_kit_repair.rb --record --observed "$OBSERVATION_JSON"`. Include the `baseline` and `candidate` evaluator results, `repair_started_at` and `repair_finished_at`, `baseline_revision`, and the SHA-256 values for the stripped two-file Git diff (`proposed_patch_sha256`), adapter entry point, evaluator, and fixture manifest (`adapter_entrypoint_sha256`, `evaluator_sha256`, `recorded_fixture_manifest_sha256`). The recorder checks the hashes, outcomes, Ruby version, and timestamp order against its own evaluations.

Run `mise exec -- ruby scripts/record_kit_repair.rb --record` to refresh independent evaluation evidence for the same patch. This preserves both observed timestamps. A standalone start time is rejected. Run `--verify` independently before release. Changes to recorded inputs require a fresh evidence digest for new approvals. Existing approvals replay their pinned inputs. [Receipt and attempt model](adr/0001-credential-free-integration-processing.md)

## Record the demo

Record from a fresh browser session after the public Vercel alias passes the candidate SHA and poster checks. Start on the public entry and use the synthetic Sunday Dispatch workspace. [Hosted verification](deployment-runbook.md#production-flow)

| Time | Show |
|---|---|
| 0–15s | Open **Start the 90-second walkthrough**, connect the sample account, and start monitoring. Show one of two eligible opt-ins enrolled. |
| 15–30s | Simulate a signup. Show one of three eligible opt-ins enrolled and the open alert in Operations. |
| 30–55s | Open the repair review. Show the patch summary, **View source diff**, and **Independent evaluation evidence**. Approve recovery. |
| 55–75s | From **Review approved**, open **View replay result**. Show two of three eligible opt-ins enrolled, duplicate suppression after repeat replay, and the cleared alert. |
| 75–90s | Switch to Purchase-to-Tag Health to show the shared review workflow, then point to the README for the local reproducer. |

Separate the recorded **18.2-second repair time**, the simulated HTTP retry clock, and the human review time. Keep fixture labels visible. Caption the transitions and link the verified public URL from the video description.
