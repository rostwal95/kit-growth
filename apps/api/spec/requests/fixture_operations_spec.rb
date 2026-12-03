# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Fixture workflow operations", type: :request do
  include ActiveJob::TestHelper
  include ActiveSupport::Testing::TimeHelpers

  let(:path) { "/v1/welcome_sequence_health" }
  let(:purchase_path) { "/v1/purchase_to_tag_health" }
  let(:pair) { { form_id: "101", sequence_id: "201" } }
  let(:workspace) { Workspace.create!(name: "Fixture operations") }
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

  def command(action, endpoint: path, **options)
    post endpoint, params: options.merge(command: action), headers: headers, as: :json
  end

  def operations(endpoint = path)
    get endpoint, params: { include_operations: true }, headers: headers
    data.fetch("operations")
  end

  def data
    response.parsed_body.fetch("data")
  end

  def process_work
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob)
  end

  def connect_sample(endpoint = path, selected_pair = pair)
    command("connect", endpoint: endpoint)
    connection_id = data.fetch("connection_id")
    command("configure", endpoint: endpoint, connection_id: connection_id, **selected_pair)
    process_work
    command("sample_signup", endpoint: endpoint, connection_id: connection_id, request_id: SecureRandom.uuid, **selected_pair)
    target = data.fetch("receipts").find { |receipt| receipt.fetch("kind") == "sample_signup" }
    process_work
    selected_pair.merge(connection_id: connection_id, repair_receipt_id: target.fetch("id"), request_id: SecureRandom.uuid,
      evidence_digest: WelcomeSequenceHealth::RepairEvidence.digest)
  end

  it "makes operations opt-in and computes nearest-rank p95 across terminal attempts including replays" do
    get path, headers: headers
    expect(data).not_to have_key("operations")
    expect(operations).to eq(
      "processed_attempt_count" => 0, "failed_attempt_count" => 0, "queue_sample_count" => 0,
      "queue_p95_ms" => nil, "recovery_count" => 0, "median_recovery_ms" => nil, "review_count" => 0,
      "median_review_ms" => nil, "open_alert_count" => 0, "latest_alert" => nil
    )

    command("connect")
    connection_id = data.fetch("connection_id")
    expect(data).not_to have_key("operations")
    command("configure", **pair)
    baseline_id = data.fetch("receipts").sole.fetch("id")
    travel 1.second
    process_work
    19.times do |index|
      command("replay", receipt_id: baseline_id, request_id: SecureRandom.uuid)
      travel(index == 18 ? 10.seconds : 1.second)
      process_work
    end
    command("sample_signup", connection_id: connection_id, request_id: SecureRandom.uuid, **pair)
    command("pause")
    process_work
    command("resume")
    command("sample_signup", connection_id: connection_id, request_id: SecureRandom.uuid, **pair)
    travel 1.minute

    expect(operations).to include(
      "processed_attempt_count" => 20, "failed_attempt_count" => 1, "queue_sample_count" => 20,
      "queue_p95_ms" => 1_000, "open_alert_count" => 0
    )
    expect(data.fetch("receipts").count { |receipt| receipt.fetch("status") == "failed" }).to eq(2)
  end

  it "keeps an exhausted handoff open and preserves the first recovery and review across idempotent retries" do
    args = connect_sample
    initial = operations.fetch("latest_alert")
    expect(initial).to eq(
      "receipt_id" => args.fetch(:repair_receipt_id), "opened_at" => Time.current.utc.iso8601(3), "recovered_at" => nil
    )
    travel 2.seconds
    exhausted = args.merge(repair_fixture_id: "welcome-exhausted", review_duration_ms: 101)
    command("approve_simulation", **exhausted)
    process_work
    expect(operations).to include("open_alert_count" => 1, "latest_alert" => initial,
      "recovery_count" => 0, "review_count" => 1, "median_review_ms" => 101)

    command("approve_simulation", **exhausted.merge(review_duration_ms: 9999))
    expect(response).to have_http_status(:ok)
    expect(operations.fetch("median_review_ms")).to eq(101)
    travel 3.seconds
    command("approve_simulation", **args.merge(request_id: SecureRandom.uuid, review_duration_ms: 202))
    process_work
    recovered_at = Time.current.utc.iso8601(3)
    recovered_operations = operations
    expect(recovered_operations).to include(
      "review_count" => 2, "median_review_ms" => 152, "recovery_count" => 1, "median_recovery_ms" => 5_000,
      "open_alert_count" => 0, "latest_alert" => initial.merge("recovered_at" => recovered_at)
    )

    recovery = data.fetch("receipts").find { |receipt| receipt.dig("lookup_trace", "result") == "recovered" }
    expect(recovery.fetch("review_duration_ms")).to eq(202)
    expect(WelcomeSequenceDelivery.find(recovery.fetch("id")).review_duration_ms).to eq(202)
    travel(-30.seconds)
    [args.fetch(:repair_receipt_id), recovery.fetch("id")].each do |id|
      command("replay", receipt_id: id, request_id: SecureRandom.uuid)
    end
    process_work
    expect(operations).to include(recovered_operations.except("processed_attempt_count", "queue_sample_count"))
    expect(operations.fetch("processed_attempt_count")).to eq(recovered_operations.fetch("processed_attempt_count") + 2)

    travel 31.seconds
    command("sample_signup", connection_id: args.fetch(:connection_id), request_id: SecureRandom.uuid, **pair)
    process_work
    expect(operations).to include("open_alert_count" => 1, "recovery_count" => 1)
    expect(operations.fetch("latest_alert")).to include("recovered_at" => nil)
  end

  it "only recognizes a trace-less historical repair when its recorded outcome increased" do
    args = connect_sample
    sample = WelcomeSequenceDelivery.find(args.fetch(:repair_receipt_id))
    receipt = sample.welcome_sequence_monitor.active_deliveries.create!(
      id: SecureRandom.uuid, request_id: SecureRandom.uuid, kind: "repair", status: "queued",
      received_at: Time.current, queued_at: Time.current, form_id: sample.form_id, sequence_id: sample.sequence_id,
      fixture_version: sample.fixture_version, fixture_bodies: sample.fixture_bodies, fixture_sha256: sample.fixture_sha256,
      parent_receipt_id: sample.id, repair_outcome: { before: { enrolled_count: 1 }, after: { enrolled_count: 1 } }
    )
    travel 1.second
    receipt.next_attempt!(operation: "delivery").finish!(status: "processed")
    expect(operations).to include("open_alert_count" => 1, "recovery_count" => 0)
    receipt.update!(repair_outcome: { before: { enrolled_count: 1 }, after: { enrolled_count: 2 } })
    expect(operations).to include("open_alert_count" => 0, "recovery_count" => 1, "median_recovery_ms" => 1000)
  end

  it "validates supplied durations and isolates alerts and reviews by pair and workflow" do
    args = connect_sample
    [-1, 1.5, "100", false, [], { ms: 2 }, 86_400_001].each do |invalid|
      command("approve_simulation", **args.merge(review_duration_ms: invalid))
      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body.dig("error", "code")).to eq("invalid_review_duration")
    end
    expect(operations).to include("review_count" => 0, "open_alert_count" => 1)
    command("approve_simulation", **args.merge(review_duration_ms: 0))
    process_work
    expect(operations).to include("processed_attempt_count" => 3, "review_count" => 1, "median_review_ms" => 0,
      "recovery_count" => 1, "median_recovery_ms" => 0)

    purchase_args = connect_sample(purchase_path, { form_id: "401", sequence_id: "301" })
    expect(operations(purchase_path)).to include("processed_attempt_count" => 2, "open_alert_count" => 1, "review_count" => 0)
    expect(operations).to include("processed_attempt_count" => 3, "open_alert_count" => 0, "review_count" => 1)
    command("approve_simulation", endpoint: purchase_path, **purchase_args.merge(review_duration_ms: 86_400_000))
    process_work
    expect(operations(purchase_path)).to include("review_count" => 1, "median_review_ms" => 86_400_000, "recovery_count" => 1)

    command("configure", form_id: "102", sequence_id: "202")
    process_work
    expect(operations).to include("processed_attempt_count" => 4, "open_alert_count" => 0, "review_count" => 0,
      "recovery_count" => 0, "latest_alert" => nil)
    command("configure", **pair)
    expect(operations).to include("processed_attempt_count" => 4, "review_count" => 1, "recovery_count" => 1)
    command("disconnect")
    command("connect")
    expect(operations).to include("processed_attempt_count" => 0, "review_count" => 0, "recovery_count" => 0)
    expect(operations(purchase_path)).to include("processed_attempt_count" => 3, "review_count" => 1, "recovery_count" => 1)
  end
end
