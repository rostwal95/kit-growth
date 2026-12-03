# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Broadcast send idempotency", type: :request do
  include ActiveSupport::Testing::TimeHelpers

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
  let(:all_active) { { audience: { type: "all_active" } } }

  around do |example|
    previous_adapter = ActiveJob::Base.queue_adapter
    ActiveJob::Base.queue_adapter = :test
    example.run
  ensure
    ActiveJob::Base.queue_adapter = previous_adapter
  end

  def reviewed(payload)
    post "/v1/broadcasts/#{broadcast.id}/review", params: payload, headers: headers, as: :json
    expect(response).to have_http_status(:ok)
    payload.merge(review_revision: response.parsed_body.dig("data", "revision"))
  end

  it "requires an idempotency key" do
    post "/v1/broadcasts/#{broadcast.id}/send", headers: headers, as: :json

    expect(response).to have_http_status(:bad_request)
    expect(response.parsed_body.dig("error", "code")).to eq("idempotency_key_required")
  end

  it "allows members to edit drafts and reserves approval, sending and cancellation for admins or owners" do
    member = create_user
    add_membership(user: member, workspace: workspace, role: "member")
    member_headers = bearer_headers(user: member, workspace: workspace)
    path = "/v1/broadcasts/#{broadcast.id}"

    get path, headers: member_headers
    expect(response.parsed_body["can_send"]).to be(false)
    patch path, params: { broadcast: { subject: "Member draft" } }, headers: member_headers, as: :json
    expect(response).to have_http_status(:ok)

    post "#{path}/review", params: all_active, headers: member_headers, as: :json
    expect(response).to have_http_status(:forbidden)
    approval = reviewed(all_active).merge(scheduled_for: 2.hours.from_now.iso8601)
    post "#{path}/send", params: approval, headers: member_headers.merge("Idempotency-Key" => "member-send"), as: :json
    expect(response).to have_http_status(:forbidden)
    expect(broadcast.broadcast_send_batches).to be_empty

    admin = create_user
    add_membership(user: admin, workspace: workspace, role: "admin")
    admin_headers = bearer_headers(user: admin, workspace: workspace)
    post "#{path}/send", params: approval, headers: admin_headers.merge("Idempotency-Key" => "admin-send"), as: :json
    expect(response).to have_http_status(:accepted)
    expect(broadcast.reload).to be_scheduled

    patch path, params: { broadcast: { status: "draft" } }, headers: member_headers, as: :json
    expect(response).to have_http_status(:forbidden)
    expect(broadcast.reload).to be_scheduled
    patch path, params: { broadcast: { status: "draft" } }, headers: admin_headers, as: :json
    expect(response).to have_http_status(:ok)
    expect(broadcast.reload).to be_draft
  end

  it "replays the original response without creating a second batch" do
    request_headers = headers.merge("Idempotency-Key" => "send-123")
    payload = reviewed(all_active)

    post "/v1/broadcasts/#{broadcast.id}/send", params: payload, headers: request_headers, as: :json
    first_response = response.parsed_body
    expect(response).to have_http_status(:accepted)
    expect(response.headers["X-Idempotent-Replay"]).to eq("false")

    expect do
      post "/v1/broadcasts/#{broadcast.id}/send", params: payload, headers: request_headers, as: :json
    end.not_to have_enqueued_job(BroadcastSendBatchJob)

    expect(response).to have_http_status(:accepted)
    expect(response.headers["X-Idempotent-Replay"]).to eq("true")
    expect(response.parsed_body).to eq(first_response)
    expect(BroadcastSendBatch.where(broadcast: broadcast).count).to eq(1)
    expect(BroadcastRecipient.where(send_batch: broadcast.broadcast_send_batches.first).count).to eq(1)
  end

  it "accepts a saved send during a queue timeout and dispatches it on retry" do
    request_headers = headers.merge("Idempotency-Key" => "send-queue-timeout")
    payload = reviewed(all_active)
    path = "/v1/broadcasts/#{broadcast.id}/send"
    allow(BroadcastSendBatchJob).to receive(:perform_later).and_raise(ConnectionPool::TimeoutError)

    post path, params: payload, headers: request_headers, as: :json
    expect(response).to have_http_status(:accepted)
    first_response = response.parsed_body
    batch = broadcast.broadcast_send_batches.sole
    expect(batch.last_enqueued_at).to be_nil

    allow(BroadcastSendBatchJob).to receive(:perform_later).and_call_original
    expect do
      post path, params: payload, headers: request_headers, as: :json
    end.to have_enqueued_job(BroadcastSendBatchJob).with(batch.id)
    expect(response).to have_http_status(:accepted)
    expect(response.parsed_body).to eq(first_response)
    expect(response.headers["X-Idempotent-Replay"]).to eq("true")
    expect(broadcast.broadcast_send_batches.reload.sole).to eq(batch)
  end

  it "rejects reuse of a key for a different audience" do
    request_headers = headers.merge("Idempotency-Key" => "send-conflict")
    payload = reviewed(all_active)
    post "/v1/broadcasts/#{broadcast.id}/send", params: payload, headers: request_headers, as: :json

    post "/v1/broadcasts/#{broadcast.id}/send",
      params: payload.merge(audience: { type: "tag", id: SecureRandom.uuid }),
      headers: request_headers,
      as: :json

    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body.dig("error", "code")).to eq("idempotency_conflict")
    expect(BroadcastSendBatch.where(broadcast: broadcast).count).to eq(1)
  end

  it "prevents a second send with a different key" do
    payload = reviewed(all_active)
    post "/v1/broadcasts/#{broadcast.id}/send",
      params: payload,
      headers: headers.merge("Idempotency-Key" => "first-key"),
      as: :json

    post "/v1/broadcasts/#{broadcast.id}/send",
      params: payload,
      headers: headers.merge("Idempotency-Key" => "second-key"),
      as: :json

    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body.dig("error", "code")).to eq("broadcast_not_sendable")
    expect(IdempotencyKey.where(workspace: workspace, key: "second-key")).not_to exist
    expect(BroadcastSendBatch.where(broadcast: broadcast).count).to eq(1)
  end

  it "refuses omitted, malformed, and unknown audiences even with active subscribers" do
    request_headers = headers.merge("Idempotency-Key" => "invalid-audience")

    [{}, { audience: "all_active" }, { audience: { type: "all" } },
      { audience: { type: "all_active", id: "obsolete-selection" } },
      { audience: { type: "segment", id: SecureRandom.uuid } },
      { audience: { type: "tag", id: SecureRandom.uuid } }].each do |payload|
      post "/v1/broadcasts/#{broadcast.id}/send", params: payload, headers: request_headers, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body.dig("error", "code")).to eq("invalid_audience")
    end
    expect(broadcast.reload).to be_draft
    expect(broadcast.broadcast_send_batches).to be_empty
    expect(IdempotencyKey.where(workspace: workspace, key: "invalid-audience")).not_to exist
  end

  it "requires a review even when the audience and draft are valid" do
    post "/v1/broadcasts/#{broadcast.id}/send", params: all_active,
      headers: headers.merge("Idempotency-Key" => "missing-review"), as: :json

    expect(response).to have_http_status(:unprocessable_content)
    expect(response.parsed_body.dig("error", "code")).to eq("review_required")
    expect(broadcast.broadcast_send_batches).to be_empty
  end

  it "rejects approval after a draft edit or a same-sized recipient substitution" do
    approval = reviewed(all_active)
    request_headers = headers.merge("Idempotency-Key" => "stale-review")
    broadcast.update!(subject: "Revised subject")

    post "/v1/broadcasts/#{broadcast.id}/send", params: approval, headers: request_headers, as: :json
    expect(response.parsed_body.dig("error", "code")).to eq("stale_review")

    approval = reviewed(all_active)
    subscriber.update!(status: "unsubscribed")
    workspace.subscribers.create!(email: "different@example.test", status: "active")
    post "/v1/broadcasts/#{broadcast.id}/send", params: approval, headers: request_headers, as: :json
    expect(response).to have_http_status(:conflict)
    expect(response.parsed_body.dig("error", "code")).to eq("stale_review")
    expect(broadcast.broadcast_send_batches).to be_empty
    expect(IdempotencyKey.where(workspace: workspace, key: "stale-review")).not_to exist

    post "/v1/broadcasts/#{broadcast.id}/send", params: reviewed(all_active), headers: request_headers, as: :json
    expect(response).to have_http_status(:accepted)
    expect(broadcast.broadcast_send_batches.sole.broadcast_recipients.pluck(:email)).to eq(["different@example.test"])
  end

  it "refuses empty and invalid segment rules" do
    segment = workspace.segments.create!(name: "Invalid segment", rules: { op: "and", children: [] })
    request_headers = headers.merge("Idempotency-Key" => "invalid-segment")
    payload = { audience: { type: "segment", id: segment.id } }

    [[], [{ field: "email", op: "contains", value: "" }]].each do |children|
      segment.update!(rules: { op: "and", children: children })
      approval = reviewed(payload)
      expect(response.parsed_body.dig("data", "recipient_count")).to eq(0)
      post "/v1/broadcasts/#{broadcast.id}/send", params: approval, headers: request_headers, as: :json
      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body.dig("error", "code")).to eq("no_recipients")
    end
    expect(broadcast.broadcast_send_batches).to be_empty
  end

  it "sends only to active recipients with the selected tag" do
    tag = workspace.tags.create!(name: "Welcome")
    other = workspace.subscribers.create!(email: "unsubscribed@example.test", status: "unsubscribed")
    workspace.subscribers.create!(email: "unselected@example.test", status: "active")
    tag.subscribers << [subscriber, other]

    post "/v1/broadcasts/#{broadcast.id}/send",
      params: reviewed(audience: { type: "tag", id: tag.id }),
      headers: headers.merge("Idempotency-Key" => "selected-tag"),
      as: :json

    expect(response).to have_http_status(:accepted)
    expect(response.parsed_body.dig("data", "total_recipients")).to eq(1)
    expect(broadcast.broadcast_send_batches.first.broadcast_recipients.pluck(:subscriber_id)).to eq([subscriber.id])
  end

  it "persists a future send with its approved audience and content, and replays the same request" do
    tag = workspace.tags.create!(name: "Scheduled readers")
    tag.subscribers << subscriber
    workspace.subscribers.create!(email: "unselected@example.test")
    send_time = 2.hours.from_now.change(usec: 0)
    payload = reviewed(scheduled_for: send_time.iso8601, audience: { type: "tag", id: tag.id })
    approved_html = response.parsed_body.dig("data", "html")
    request_headers = headers.merge("Idempotency-Key" => "scheduled-tag")

    expect do
      post "/v1/broadcasts/#{broadcast.id}/send", params: payload, headers: request_headers, as: :json
    end.not_to have_enqueued_job(BroadcastSendBatchJob)
    expect(response).to have_http_status(:accepted)
    first_response = response.parsed_body
    expect(Time.iso8601(first_response.dig("data", "scheduled_for"))).to eq(send_time)
    expect(broadcast.reload).to have_attributes(status: "scheduled", scheduled_for: send_time)
    batch = broadcast.broadcast_send_batches.sole
    expect(batch).to have_attributes(status: "queued", run_at: send_time)
    expect(batch.audience).to include("id" => tag.id, "label" => "Tag: Scheduled readers")
    expect(batch.approved_content).to include("subject" => "Hello", "document" => broadcast.document, "rendered_html" => approved_html)
    expect(batch.broadcast_recipients.pluck(:subscriber_id)).to eq([subscriber.id])

    post "/v1/broadcasts/#{broadcast.id}/send", params: payload, headers: request_headers, as: :json
    expect(response).to have_http_status(:accepted)
    expect(response.headers["X-Idempotent-Replay"]).to eq("true")
    expect(response.parsed_body).to eq(first_response)

    post "/v1/broadcasts/#{broadcast.id}/send", params: payload,
      headers: headers.merge("Idempotency-Key" => "duplicate-scheduled-tag"), as: :json
    expect(response).to have_http_status(:conflict)
    expect(broadcast.broadcast_send_batches.count).to eq(1)

    get "/v1/broadcasts/#{broadcast.id}", headers: headers
    expect(response.parsed_body.fetch("audience")).to include("id" => tag.id, "label" => "Tag: Scheduled readers")
  end

  it "requires a future instant with a time zone and leaves invalid approvals unreserved" do
    request_headers = headers.merge("Idempotency-Key" => "bad-schedule")
    ["2026-09-10T12:00:00", "tomorrow", 1.hour.ago.iso8601].each do |value|
      post "/v1/broadcasts/#{broadcast.id}/send", params: all_active.merge(scheduled_for: value),
        headers: request_headers, as: :json
      expect(response).to have_http_status(:unprocessable_content)
      expect(response.parsed_body.dig("error", "code")).to eq("invalid_schedule")
    end
    expect(broadcast.reload).to be_draft
    expect(broadcast.broadcast_send_batches).to be_empty
    expect(IdempotencyKey.where(workspace: workspace, key: "bad-schedule")).not_to exist
  end

  it "blocks generic scheduling and editing an approved schedule, and cancels it explicitly" do
    path = "/v1/broadcasts/#{broadcast.id}"
    send_time = 1.hour.from_now.change(usec: 0)

    patch path, params: { broadcast: { status: "scheduled", scheduled_for: send_time.iso8601 } },
      headers: headers, as: :json
    expect(response).to have_http_status(:unprocessable_content)
    expect(response.parsed_body.dig("error", "code")).to eq("approval_required")

    post "#{path}/send", params: reviewed(all_active).merge(scheduled_for: send_time.iso8601),
      headers: headers.merge("Idempotency-Key" => "cancel-schedule"), as: :json
    expect(response).to have_http_status(:accepted)
    batch = broadcast.broadcast_send_batches.sole

    patch path, params: { broadcast: { subject: "Edited after approval" } }, headers: headers, as: :json
    expect(response).to have_http_status(:conflict)

    patch path, params: { broadcast: { status: "draft", scheduled_for: nil } }, headers: headers, as: :json
    expect(response).to have_http_status(:ok)
    expect(broadcast.reload).to have_attributes(status: "draft", scheduled_for: nil, subject: "Hello")
    expect(batch.reload.status).to eq("cancelled")
    expect(batch.broadcast_recipients.pluck(:status)).to eq(["cancelled"])
    travel_to(send_time + 1.minute) do
      expect { BroadcastSendBatchJob.perform_now(batch.id) }.not_to change { ActionMailer::Base.deliveries.length }
    end
  end

  it "reports only confirmed mail handoffs even when the batch partially fails" do
    queued_subscriber = workspace.subscribers.create!(email: "queued@example.test", status: "active")
    other_subscriber = workspace.subscribers.create!(email: "second-confirmed@example.test", status: "active")
    request_headers = headers.merge("Idempotency-Key" => "partial-delivery")
    post "/v1/broadcasts/#{broadcast.id}/send", params: reviewed(all_active), headers: request_headers, as: :json
    expect(response).to have_http_status(:accepted)
    batch = broadcast.broadcast_send_batches.sole

    get "/v1/analytics/broadcasts/latest", headers: headers
    expect(response.parsed_body.fetch("data")).to be_nil
    get "/v1/broadcasts", headers: headers
    expect(response.parsed_body.sole.fetch("metrics")).to include(
      "sent_count" => 0, "open_rate" => nil, "click_rate" => nil
    )

    delivered_at = Time.current.change(usec: 0)
    batch.broadcast_recipients.find_by!(subscriber: subscriber).update!(status: "sent", delivered_at: delivered_at)
    batch.broadcast_recipients.find_by!(subscriber: other_subscriber).update!(status: "sent", delivered_at: delivered_at)
    batch.broadcast_recipients.find_by!(subscriber: queued_subscriber).update!(status: "uncertain")
    batch.update!(status: "failed")
    broadcast.update!(status: "failed")

    get "/v1/analytics/broadcasts/latest", headers: headers
    expect(response.parsed_body.fetch("data")).to include(
      "id" => broadcast.id, "delivered" => 2, "sent_at" => delivered_at.iso8601
    )
    get "/v1/analytics/broadcasts", headers: headers
    expect(response.parsed_body.dig("data", "current", "sent")).to eq(1)

    get "/v1/subscribers/#{queued_subscriber.id}/email_history", headers: headers
    expect(response.parsed_body.fetch("data").sole).to include(
      "subject" => "Hello", "status" => "uncertain", "sent_at" => nil
    )
  end
end
