# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Purchase-to-Tag Health", type: :request do
  include ActiveJob::TestHelper
  include ActiveSupport::Testing::TimeHelpers

  let(:path) { "/v1/purchase_to_tag_health" }
  let(:welcome_path) { "/v1/welcome_sequence_health" }
  let(:workspace) { Workspace.create!(name: "Course launch") }
  let(:user) { create_user }
  let(:headers) do
    add_membership(user: user, workspace: workspace)
    bearer_headers(user: user, workspace: workspace)
  end
  let(:pair) { { form_id: "402", sequence_id: "302" } }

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

  def status(endpoint = path, **params)
    get endpoint, params: params, headers: headers
    data
  end

  def data
    response.parsed_body.fetch("data")
  end

  def monitored_purchase
    command("connect")
    connection_id = data.fetch("connection_id")
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      command("configure", connection_id: connection_id, **pair)
      command("sample_signup", connection_id: connection_id, request_id: SecureRandom.uuid, **pair)
    end
    status
  end

  def reviewed_sample(snapshot)
    target = snapshot.fetch("receipts").find { |receipt| receipt.fetch("repairable") }
    pair.merge(connection_id: snapshot.fetch("connection_id"), repair_receipt_id: target.fetch("id"),
      evidence_digest: WelcomeSequenceHealth::RepairEvidence.digest, request_id: SecureRandom.uuid)
  end

  it "tags a distinct order from a repeat buyer through the same reviewed, pinned replay" do
    command("connect")
    connection_id = data.fetch("connection_id")
    expect(data.fetch("forms").pluck("id", "name")).to eq(
      [["401", "Sunday Dispatch Course"], ["402", "Field Notes Workshop"]]
    )
    expect(data.fetch("sequences").pluck("id", "name")).to eq(
      [["301", "Course buyer"], ["302", "Workshop buyer"]]
    )
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { command("configure", connection_id: connection_id, **pair) }
    expect(status.fetch("report")).to include("eligible_count" => 2, "enrolled_count" => 1, "pending_count" => 1)
    command("approve_simulation", connection_id: connection_id, request_id: SecureRandom.uuid, **pair)
    expect(response).to have_http_status(:unprocessable_content)

    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      command("sample_signup", connection_id: connection_id, request_id: SecureRandom.uuid, **pair)
    end
    before = status
    expect(before.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 1, "pending_count" => 1)
    args = reviewed_sample(before)
    command("approve_simulation", **args, repair_fixture_id: "welcome-recovery")
    expect(response).to have_http_status(:unprocessable_content)

    historical = WelcomeSequenceDelivery.where(id: before.fetch("receipts").pluck("id"))
    purchase_events = historical.flat_map(&:fixture_bodies).flat_map { |body| JSON.parse(body).fetch("events") }
      .select { |event| event.fetch("type") == "purchase.created" }
    expect(purchase_events.map { |event| event.dig("data", "subscriber", "id") }.uniq.size).to eq(1)
    expect(purchase_events.map { |event| event.dig("data", "order", "id") }.uniq.size).to eq(4)

    expect do
      perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { command("approve_simulation", **args) }
    end.not_to change(Purchase, :count)
    recovered = status
    expect(recovered.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 2, "median_minutes" => 11.5)
    receipt = recovered.fetch("receipts").find { |record| record.fetch("kind") == "repair" }
    expect(receipt).to include("repair_fixture_id" => "tag-handoff", "fixture_version" => "purchase-to-tag-v2",
      "parent_receipt_id" => args.fetch(:repair_receipt_id), "duplicate_count" => 1, "reviewed_by_user_id" => user.id)
    expect(receipt.fetch("lookup_trace")).to include(
      "result" => "recovered", "status" => 200, "attempts" => 3, "retry_delays_seconds" => [60, 120]
    )
    expect(receipt.fetch("lookup_trace").fetch("steps").pluck("elapsed_seconds", "status")).to eq(
      [[0, 429], [60, 429], [180, 200]]
    )
    pinned = WelcomeSequenceDelivery.find(receipt.fetch("id"))
    acknowledgement, input = pinned.resolved_fixture_bodies.map { |body| JSON.parse(body).fetch("events").sole }
    expect(acknowledgement.dig("data", "order")).to eq(input.dig("data", "order"))
    expect(acknowledgement.dig("data", "subscriber")).to eq(input.dig("data", "subscriber"))
    expect(acknowledgement.dig("data", "tag", "id")).to eq(302)
    expect(acknowledgement.dig("data", "product")).to be_nil

    expect(KitApi::FixtureReplay).not_to receive(:call)
    expect do
      perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
        command("replay", receipt_id: receipt.fetch("id"), request_id: SecureRandom.uuid)
      end
    end.not_to change(Event, :count)
    replayed = status.fetch("receipts").find { |record| record.fetch("id") == receipt.fetch("id") }
    expect(replayed).to include("lookup_trace" => receipt.fetch("lookup_trace"), "duplicate_count" => 2,
      "repair_outcome" => receipt.fetch("repair_outcome"))
  end

  it "isolates purchase and welcome installations, event history and replay targets" do
    command("connect", endpoint: welcome_path)
    welcome_id = data.fetch("connection_id")
    perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) do
      command("configure", endpoint: welcome_path, form_id: "101", sequence_id: "201")
    end
    welcome = status(welcome_path)

    purchase = monitored_purchase
    expect(purchase.fetch("connection_id")).not_to eq(welcome_id)
    expect(status(welcome_path, workflow_key: "purchase-to-tag-health")).to eq(welcome)
    command("replay", receipt_id: welcome.fetch("receipts").sole.fetch("id"))
    expect(response).to have_http_status(:not_found)
    command("replay", endpoint: welcome_path, receipt_id: purchase.fetch("receipts").first.fetch("id"))
    expect(response).to have_http_status(:not_found)

    command("disconnect")
    expect(status).to include("status" => "disconnected", "receipts" => [])
    expect(status(welcome_path)).to eq(welcome)
    other = create_user
    add_membership(user: other, workspace: workspace, role: "member")
    member = bearer_headers(user: other, workspace: workspace)
    get path, headers: member
    expect(response).to have_http_status(:ok)
    post path, params: { command: "connect" }, headers: member, as: :json
    expect(response).to have_http_status(:forbidden)
  end

  it "keeps the order untagged if the provider response has the wrong tag" do
    args = reviewed_sample(monitored_purchase)
    allow(KitApi::FixtureReplay).to receive(:call).and_wrap_original do |replay, **options|
      replay.call(**options).merge(body: { "subscriber" => { "id" => 502 }, "tag" => { "id" => 999 } })
    end

    expect do
      perform_enqueued_jobs(only: WelcomeSequenceFixtureJob) { command("approve_simulation", **args) }
    end.not_to change(Event, :count)
    health = status
    expect(health.fetch("report")).to include("eligible_count" => 3, "enrolled_count" => 1)
    expect(health.fetch("latest_repair_outcome").fetch("lookup_trace")).to include(
      "result" => "invalid_response", "status" => 200
    )
  end
end
