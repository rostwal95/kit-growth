# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Broadcast send idempotency", type: :request do
  let(:workspace) { Workspace.create!(name: "Broadcast Workspace") }
  let(:owner) { create_user }
  let(:broadcast) do
    Broadcast.create!(
      workspace: workspace,
      name: "Reliable send",
      subject: "Hello",
      document: { "type" => "doc", "content" => [] },
      status: "draft",
      created_at: Time.current
    )
  end
  let!(:subscriber) do
    Subscriber.create!(workspace: workspace, email: "reader@example.com", status: "active")
  end
  let(:headers) do
    add_membership(user: owner, workspace: workspace)
    bearer_headers(user: owner, workspace: workspace)
  end

  around do |example|
    previous_adapter = ActiveJob::Base.queue_adapter
    ActiveJob::Base.queue_adapter = :test
    example.run
  ensure
    ActiveJob::Base.queue_adapter = previous_adapter
  end

  it "requires an idempotency key" do
    post "/v1/broadcasts/#{broadcast.id}/send", headers: headers, as: :json

    expect(response).to have_http_status(:bad_request)
    expect(response.parsed_body.dig("error", "code")).to eq("idempotency_key_required")
  end

  it "replays the original response without creating a second batch" do
    request_headers = headers.merge("Idempotency-Key" => "send-123")

    post "/v1/broadcasts/#{broadcast.id}/send", headers: request_headers, as: :json
    first_response = response.parsed_body
    expect(response).to have_http_status(:accepted)
    expect(response.headers["X-Idempotent-Replay"]).to eq("false")

    post "/v1/broadcasts/#{broadcast.id}/send", headers: request_headers, as: :json

    expect(response).to have_http_status(:accepted)
    expect(response.headers["X-Idempotent-Replay"]).to eq("true")
    expect(response.parsed_body).to eq(first_response)
    expect(BroadcastSendBatch.where(broadcast: broadcast).count).to eq(1)
    expect(BroadcastRecipient.where(send_batch: broadcast.broadcast_send_batches.first).count).to eq(1)
  end

  it "rejects reuse of a key for a different audience" do
    request_headers = headers.merge("Idempotency-Key" => "send-conflict")
    post "/v1/broadcasts/#{broadcast.id}/send", headers: request_headers, as: :json

    post "/v1/broadcasts/#{broadcast.id}/send",
      params: { audience: { type: "tag", id: SecureRandom.uuid } },
      headers: request_headers,
      as: :json

    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body.dig("error", "code")).to eq("idempotency_conflict")
    expect(BroadcastSendBatch.where(broadcast: broadcast).count).to eq(1)
  end

  it "prevents a second send with a different key" do
    post "/v1/broadcasts/#{broadcast.id}/send",
      headers: headers.merge("Idempotency-Key" => "first-key"),
      as: :json

    post "/v1/broadcasts/#{broadcast.id}/send",
      headers: headers.merge("Idempotency-Key" => "second-key"),
      as: :json

    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body.dig("error", "code")).to eq("broadcast_not_sendable")
    expect(IdempotencyKey.where(workspace: workspace, key: "second-key")).not_to exist
    expect(BroadcastSendBatch.where(broadcast: broadcast).count).to eq(1)
  end
end
