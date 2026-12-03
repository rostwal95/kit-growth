# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Welcome Sequence Health", type: :request do
  include ActiveJob::TestHelper
  include ActiveSupport::Testing::TimeHelpers

  let(:path) { "/v1/welcome_sequence_health" }
  let(:workspace) { Workspace.create!(name: "Sunday Dispatch fixture") }
  let(:user) { create_user }
  let(:headers) do
    add_membership(user: user, workspace: workspace)
    bearer_headers(user: user, workspace: workspace)
  end

  around do |example|
    previous_adapter = ActiveJob::Base.queue_adapter
    ActiveJob::Base.queue_adapter = :test
    freeze_time { example.run }
  ensure
    ActiveJob::Base.queue_adapter = previous_adapter
  end

  def apply_command(command, **options)
    options = { connection_id: @connection_id }.merge(options)
    post path, params: options.merge(command: command), headers: headers, as: :json
    @connection_id = data.fetch("connection_id") if response.successful?
  end

  def data
    response.parsed_body.fetch("data")
  end

  def reload_health(receipt_cursor: nil)
    get path, params: { receipt_cursor: receipt_cursor }.compact, headers: headers
    data
  end

  it "measures the monitored pair, approves a follow-up and replays an immutable delivery" do
    expect(reload_health).to include("status" => "disconnected", "report" => nil)
    apply_command("connect")
    expect(data).to include("status" => "connected")

    apply_command("configure", form_id: "101", sequence_id: "201")
    expect(data.fetch("receipts").first).to include("kind" => "baseline", "status" => "queued")
    expect(data.fetch("report")).to include("eligible_count" => 0, "enrollment_rate" => nil)
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob)
    expect(reload_health.fetch("report")).to include(
      "eligible_count" => 2, "enrolled_count" => 1, "pending_count" => 1, "enrollment_rate" => 0.5,
      "median_minutes" => 20.0
    )

    sample_request = SecureRandom.uuid
    sample_options = { request_id: sample_request, form_id: "101", sequence_id: "201" }
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { apply_command("sample_signup", **sample_options) }
    expect(reload_health.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 1)
    expect do
      perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { apply_command("sample_signup", **sample_options) }
    end.not_to change(Event, :count)

    approval_request = SecureRandom.uuid
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      apply_command("approve_simulation", request_id: approval_request, form_id: "101", sequence_id: "201")
    end
    expect(reload_health.fetch("monitor")).to include("simulation_approved" => true)
    expect(data.fetch("report")).to include("eligible_count" => 4, "enrolled_count" => 2, "median_minutes" => 15.0)
    receipt = data.fetch("receipts").find { |candidate| candidate.fetch("kind") == "simulation" }
    expect(receipt).to include("event_count" => 2, "duplicate_count" => 0)

    expect do
      perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { apply_command("replay", receipt_id: receipt.fetch("id")) }
    end.not_to change(Event, :count)
    replayed = reload_health.fetch("receipts").find { |candidate| candidate.fetch("id") == receipt.fetch("id") }
    expect(replayed).to include("status" => "processed", "duplicate_count" => 2, "attempt_count" => 2)
    expect(replayed.fetch("attempts").pluck("operation", "status", "duplicate_count")).to eq(
      [["delivery", "processed", 0], ["replay", "processed", 2]]
    )
    expect(replayed.fetch("fixture_sha256")).to eq(receipt.fetch("fixture_sha256"))
    expect(replayed).not_to have_key("payload")
    expect(replayed).not_to have_key("connection_id")
  end

  it "blocks queued delivery while paused and allows recovery after reconnecting an expired install" do
    apply_command("connect")
    apply_command("configure", form_id: "102", sequence_id: "202")
    receipt = data.fetch("receipts").first
    apply_command("pause")
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob)
    expect(reload_health.fetch("receipts").first).to include("status" => "failed", "error_code" => "connection_inactive")
    apply_command("replay", receipt_id: receipt.fetch("id"))
    expect(response).to have_http_status(:conflict)

    apply_command("expire")
    expect(data).to include("status" => "expired")
    apply_command("resume")
    expect(response).to have_http_status(:conflict)
    apply_command("connect")
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { apply_command("replay", receipt_id: receipt.fetch("id")) }
    expect(reload_health.fetch("report")).to include("eligible_count" => 2)

    apply_command("disconnect")
    expect(data).to include("status" => "disconnected", "monitor" => nil, "receipts" => [])
    apply_command("connect")
    expect(data).to include("status" => "connected", "monitor" => nil, "receipts" => [])
    apply_command("replay", receipt_id: receipt.fetch("id"))
    expect(response).to have_http_status(:not_found)
  end

  it "allows only workspace members to read and administrators to change the integration" do
    get path
    expect(response).to have_http_status(:unauthorized)

    apply_command("connect")
    other_user = create_user
    outsider_headers = bearer_headers(user: other_user, workspace: workspace)
    get path, headers: outsider_headers
    expect(response).to have_http_status(:forbidden)

    add_membership(user: other_user, workspace: workspace, role: "member")
    get path, headers: outsider_headers
    expect(data).to include("status" => "connected")
    post path, params: { command: "disconnect" }, headers: outsider_headers, as: :json
    expect(response).to have_http_status(:forbidden)
  end

  it "rejects forged health observations through generic and pixel ingestion" do
    post "/v1/events", params: { event_id: SecureRandom.uuid, event_type: "kit_form_opt_in_observed" },
      headers: headers, as: :json
    expect(response).to have_http_status(:forbidden)

    get "/v1/pixel.gif", params: { workspace_id: workspace.id, event_type: "kit_sequence_enrollment_observed" }
    expect(response).to have_http_status(:forbidden)
  end

  it "isolates history for pairs with the same form and restores it when switching back" do
    apply_command("connect")
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      apply_command("configure", form_id: "101", sequence_id: "201")
      apply_command("approve_simulation", form_id: "101", sequence_id: "201")
    end
    expect(reload_health.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 2)

    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      apply_command("configure", form_id: "101", sequence_id: "202")
    end
    expect(reload_health.fetch("report")).to include("eligible_count" => 2, "enrolled_count" => 1)
    expect(data.fetch("monitor")).to include("simulation_approved" => false)
    apply_command("approve_simulation", form_id: "101", sequence_id: "201")
    expect(response).to have_http_status(:conflict)
    apply_command("sample_signup", request_id: SecureRandom.uuid, form_id: "101", sequence_id: "201")
    expect(response).to have_http_status(:conflict)

    expect { apply_command("configure", form_id: "101", sequence_id: "201") }.not_to change(Event, :count)
    expect(data.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 2)
  end

  it "recovers a persisted attempt after the first enqueue times out" do
    apply_command("connect")
    allow(WelcomeSequenceFixtureJob).to receive(:perform_later).and_raise(ConnectionPool::TimeoutError)
    apply_command("configure", form_id: "101", sequence_id: "201")
    expect(response).to have_http_status(:ok)
    expect(reload_health.fetch("receipts").first).to include("status" => "queued")

    allow(WelcomeSequenceFixtureJob).to receive(:perform_later).and_call_original
    travel WelcomeSequenceHealth::DispatchPending::LEASE + 1.second
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { WelcomeSequenceHealth::DispatchPending.call }
    expect(reload_health.fetch("receipts").first).to include("status" => "processed", "attempt_count" => 1)
  end

  it "makes an expired delivery replayable and leaves the queued job unable to overwrite its attempt" do
    apply_command("connect")
    apply_command("configure", form_id: "101", sequence_id: "201")
    receipt = data.fetch("receipts").first
    original_attempt_id = receipt.fetch("attempts").sole.fetch("id")
    travel WelcomeSequenceDeliveryAttempt::EXPIRY + 1.second
    expect(reload_health.fetch("receipts").first).to include("status" => "failed", "error_code" => "delivery_timed_out")
    expect(WelcomeSequenceDeliveryAttempt.find(original_attempt_id).status).to eq("queued")

    replay_id = SecureRandom.uuid
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      apply_command("replay", receipt_id: receipt.fetch("id"), request_id: replay_id)
    end
    WelcomeSequenceFixtureJob.perform_now(original_attempt_id)
    apply_command("replay", receipt_id: receipt.fetch("id"), request_id: replay_id)

    delivery = reload_health.fetch("receipts").first
    expect(delivery).to include("status" => "processed", "attempt_count" => 2, "duplicate_count" => 0)
    expect(delivery.fetch("attempts").pluck("status", "error_code")).to eq(
      [["failed", "delivery_timed_out"], ["processed", nil]]
    )
    expect(workspace.events.where(source: WelcomeSequenceHealth::Manifest::SOURCE).count).to eq(4)
  end

  it "paginates tied timestamps and refreshes a terminal replay together with workspace-wide evidence" do
    pair = { form_id: "101", sequence_id: "201" }
    apply_command("connect")
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { apply_command("configure", **pair) }
    baseline = reload_health.fetch("receipts").sole
    travel 1.second
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      20.times { apply_command("sample_signup", **pair, request_id: SecureRandom.uuid) }
    end
    newest = reload_health
    cursor = newest.fetch("next_receipt_cursor")
    expect(newest.fetch("receipts").map { |receipt| receipt.fetch("id") }.uniq.size).to eq(20)
    older = reload_health(receipt_cursor: cursor)
    expect(older.fetch("receipts").sole.fetch("id")).to eq(baseline.fetch("id"))
    expect(older.fetch("next_receipt_cursor")).to be_nil

    apply_command("replay", receipt_id: baseline.fetch("id"), receipt_cursor: cursor, request_id: SecureRandom.uuid)
    pending = data.fetch("pending_attempt_id")
    expect(data.fetch("receipts").sole.fetch("status")).to eq("queued")
    expect(reload_health.fetch("pending_attempt_id")).to eq(pending)
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob)
    terminal = reload_health(receipt_cursor: cursor)
    expect(terminal.fetch("pending_attempt_id")).to be_nil
    expect(terminal.fetch("receipts").sole).to include("status" => "processed", "attempt_count" => 2)
    expect(terminal.fetch("report")).to include("eligible_count" => 22, "enrolled_count" => 1)

    previous_connection = terminal.fetch("connection_id")
    apply_command("disconnect")
    apply_command("connect")
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { apply_command("configure", **pair) }
    expect(data.fetch("connection_id")).not_to eq(previous_connection)
    apply_command("approve_simulation", **pair, connection_id: previous_connection)
    expect(response).to have_http_status(:conflict)
    apply_command("sample_signup", **pair, connection_id: nil)
    expect(response).to have_http_status(:conflict)
    get path, params: { receipt_cursor: cursor }, headers: headers
    expect(response).to have_http_status(:not_found)
  end

  it "ties an approved repair to exactly one signup, reviewed digest, and append-only replay history" do
    pair = { form_id: "101", sequence_id: "201" }
    apply_command("connect")
    sample_request_id = SecureRandom.uuid
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      apply_command("configure", **pair)
      apply_command("sample_signup", **pair, request_id: sample_request_id)
    end
    target = reload_health.fetch("receipts").find { |receipt| receipt.fetch("repairable") }
    prior = WelcomeSequenceDelivery.find(target.fetch("id"))
    args = pair.merge(repair_receipt_id: prior.id, evidence_digest: WelcomeSequenceHealth::RepairEvidence.digest,
      request_id: SecureRandom.uuid)
    apply_command("approve_simulation", **args.merge(evidence_digest: "b" * 64))
    expect(response).to have_http_status(:conflict)
    expect(WelcomeSequenceDelivery.where(kind: "repair")).to be_empty

    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { apply_command("approve_simulation", **args) }
    health = reload_health
    expect(health.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 2)
    expect(health.fetch("monitor")).to include("simulation_approved" => false)
    recovered = health.fetch("receipts").find { |receipt| receipt.fetch("kind") == "repair" }
    expect(recovered).to include("parent_receipt_id" => prior.id, "duplicate_count" => 1,
      "repair_fixture_id" => "welcome-recovery",
      "reviewed_by_user_id" => user.id, "reviewed_at" => Time.current.utc.iso8601,
      "evidence_digest" => args.fetch(:evidence_digest), "repair_outcome" => {
        "before" => { "eligible_count" => 3, "enrolled_count" => 1 },
        "after" => { "eligible_count" => 3, "enrolled_count" => 2 }
      })
    lookup_trace = recovered.fetch("lookup_trace")
    expect(lookup_trace).to eq(
      "fixture_id" => "welcome-recovery", "result" => "recovered", "status" => 200, "attempts" => 2,
      "retry_delays_seconds" => [60], "steps" => [
        { "attempt" => 1, "elapsed_seconds" => 0, "status" => 429 }, { "attempt" => 2, "elapsed_seconds" => 60, "status" => 200 }
      ]
    )
    pinned = WelcomeSequenceDelivery.find(recovered.fetch("id"))
    expect(pinned.fixture_bodies).to eq(prior.fixture_bodies)
    expect(pinned.resolved_fixture_bodies.last).to eq(prior.fixture_bodies.sole)
    enrollment = JSON.parse(pinned.resolved_fixture_bodies.first).fetch("events").sole
    opt_in = JSON.parse(prior.fixture_bodies.sole).fetch("events").sole
    expect(enrollment.dig("data", "subscriber", "id")).to eq(opt_in.dig("data", "subscriber", "id"))
    expect(enrollment.dig("data", "sequence", "id")).to eq(201)
    expect(recovered).not_to have_key("fixture_bodies")
    expect(recovered).not_to have_key("fixture_plan")
    expect(recovered).not_to have_key("resolved_fixture_bodies")

    allow(WelcomeSequenceHealth::RepairEvidence).to receive(:digest).and_return("e" * 64)
    second_reviewer = create_user
    add_membership(user: second_reviewer, workspace: workspace, role: "admin")
    post path, params: args.merge(command: "approve_simulation", connection_id: health.fetch("connection_id")),
      headers: bearer_headers(user: second_reviewer, workspace: workspace), as: :json
    expect(response).to have_http_status(:conflict)
    expect { apply_command("approve_simulation", **args) }.not_to change(WelcomeSequenceDelivery, :count)
    expect(response).to have_http_status(:ok)
    apply_command("approve_simulation", **args.merge(request_id: SecureRandom.uuid))
    expect(response).to have_http_status(:conflict)
    apply_command("approve_simulation", **args.merge(evidence_digest: "b" * 64))
    expect(response).to have_http_status(:conflict)

    expect(KitApi::FixtureReplay).not_to receive(:call)
    expect do
      perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
        apply_command("replay", receipt_id: recovered.fetch("id"), request_id: SecureRandom.uuid)
      end
    end.not_to change(Event, :count)
    replay = reload_health.fetch("receipts").find { |receipt| receipt.fetch("kind") == "repair" }
    expect(replay).to include("duplicate_count" => 2, "repair_outcome" => recovered.fetch("repair_outcome"),
      "lookup_trace" => lookup_trace)
    expect(replay.fetch("attempts").pluck("duplicate_count")).to eq([1, 2])

    other = SecureRandom.uuid
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { apply_command("sample_signup", **pair, request_id: other) }
    other_target = reload_health.fetch("receipts").find { |receipt| receipt.fetch("repairable") }
    apply_command("approve_simulation", **args.merge(repair_receipt_id: other_target.fetch("id")))
    expect(response).to have_http_status(:conflict)
  end

  it "leaves a persistent 429 incomplete, then recovers the same opt-in with the transient fixture" do
    pair = { form_id: "101", sequence_id: "201" }
    apply_command("connect")
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      apply_command("configure", **pair)
      apply_command("sample_signup", **pair, request_id: SecureRandom.uuid)
    end
    signup = reload_health.fetch("receipts").find { |receipt| receipt.fetch("repairable") }
    args = pair.merge(repair_receipt_id: signup.fetch("id"), evidence_digest: WelcomeSequenceHealth::RepairEvidence.digest,
      request_id: SecureRandom.uuid, repair_fixture_id: "welcome-exhausted")

    apply_command("approve_simulation", **args.merge(repair_fixture_id: "tag-handoff"))
    expect(response).to have_http_status(:unprocessable_content)
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { apply_command("approve_simulation", **args) }
    exhausted_snapshot = reload_health
    expect(exhausted_snapshot.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 1)
    exhausted = exhausted_snapshot.fetch("receipts").find { |receipt| receipt.fetch("repair_fixture_id") == "welcome-exhausted" }
    expect(exhausted).to include("status" => "processed", "duplicate_count" => 1, "event_count" => 1)
    expect(exhausted.fetch("repair_outcome").fetch("after")).to eq(exhausted.fetch("repair_outcome").fetch("before"))
    expect(exhausted.fetch("lookup_trace")).to include("result" => "rate_limit_exhausted", "attempts" => 3,
      "status" => 429, "retry_delays_seconds" => [60, 120])
    expect(exhausted_snapshot.fetch("latest_repair_outcome").fetch("lookup_trace")).to eq(exhausted.fetch("lookup_trace"))
    expect(exhausted_snapshot.fetch("receipts").find { |receipt| receipt.fetch("id") == signup.fetch("id") })
      .to include("repairable" => true)

    apply_command("approve_simulation", **args.merge(repair_fixture_id: "welcome-recovery"))
    expect(response).to have_http_status(:conflict)
    expect do
      perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
        apply_command("replay", receipt_id: exhausted.fetch("id"), request_id: SecureRandom.uuid)
      end
    end.not_to change(Event, :count)
    expect(reload_health.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 1)

    travel 1.second
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      apply_command("approve_simulation", **args.merge(repair_fixture_id: "welcome-recovery", request_id: SecureRandom.uuid))
    end
    final = reload_health
    expect(final.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 2)
    expect(final.fetch("latest_repair_outcome").fetch("lookup_trace")).to include("result" => "recovered")
    expect(final.fetch("receipts").find { |receipt| receipt.fetch("id") == signup.fetch("id") })
      .to include("repairable" => false)
  end

  it "does not enroll a subscriber when HTTP 200 returns a different identity from the reviewed fixture" do
    pair = { form_id: "101", sequence_id: "201" }
    apply_command("connect")
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      apply_command("configure", **pair)
      apply_command("sample_signup", **pair, request_id: SecureRandom.uuid)
    end
    signup = reload_health.fetch("receipts").find { |receipt| receipt.fetch("repairable") }
    allow(KitApi::FixtureReplay).to receive(:call).and_wrap_original do |replay, **args|
      replay.call(**args).merge(body: { "subscriber" => { "id" => 999 } })
    end

    expect do
      perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
        apply_command("approve_simulation", **pair, repair_receipt_id: signup.fetch("id"),
          evidence_digest: WelcomeSequenceHealth::RepairEvidence.digest, request_id: SecureRandom.uuid)
      end
    end.not_to change(Event, :count)

    health = reload_health
    expect(health.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 1)
    expect(health.fetch("latest_repair_outcome").fetch("lookup_trace")).to include(
      "result" => "invalid_response", "status" => 200
    )
  end
end
