# frozen_string_literal: true

require "rails_helper"
require "openssl"
require "base64"

RSpec.describe "Signed SendGrid feedback", type: :request do
  include ActiveJob::TestHelper

  let(:key) { OpenSSL::PKey::EC.generate("prime256v1") }
  let(:public_key) { Base64.strict_encode64(key.public_to_der) }
  let(:workspace) { Workspace.create!(name: "Feedback fixture") }
  let(:subscriber) { workspace.subscribers.create!(email: "mail-feedback@example.test") }
  let(:timestamp) { Time.current.to_i.to_s }
  let(:recipient) { outbound_recipient(workspace, subscriber) }
  let(:bounce) do
    {
      "event" => "bounce", "type" => "bounce", "status" => "5.0.0", "bounce_classification" => "Invalid Address",
      "sg_event_id" => "synthetic_mail_event_bounce=", "smtp-id" => "<#{recipient.provider_message_id}>",
      "email" => subscriber.email, "timestamp" => timestamp.to_i, "reason" => "fixture diagnosis"
    }
  end

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with("SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY").and_return(public_key)
  end

  it "verifies literal wire bytes, supports a delayed bounce without sg_message_id, and deduplicates delivery" do
    other_workspace = Workspace.create!(name: "Other feedback workspace")
    other_subscriber = other_workspace.subscribers.create!(email: subscriber.email)
    outbound_recipient(other_workspace, other_subscriber)
    body = JSON.pretty_generate([bounce])
    original_signature = headers_for(body)

    post "/v1/webhooks/sendgrid", params: body + " ", headers: original_signature
    expect(response).to have_http_status(:unauthorized)
    expect(enqueued_jobs).to be_empty

    2.times do
      post "/v1/webhooks/sendgrid", params: body, headers: original_signature
      expect(response).to have_http_status(:accepted)
    end
    expect(subscriber.reload).to be_active
    expect(enqueued_jobs.map { |job| job.fetch(:args) }.to_json).not_to include(subscriber.email, "fixture diagnosis")
    perform_enqueued_jobs(only: ApplySendgridFeedbackJob)

    expect(subscriber.reload).to be_bounced
    expect(subscriber.bounced_at).to be_present
    expect(other_subscriber.reload).to be_active
    event = workspace.events.where(event_type: "email_bounce").sole
    expect(event).to have_attributes(source: "sendgrid", subscriber_id: subscriber.id,
      content_id: recipient.send_batch.broadcast_id, occurred_at: Time.at(timestamp.to_i), properties: {})
    expect(other_workspace.events).to be_empty
  end

  it "records a late spam complaint independently of background delivery and prevents suppression rollback" do
    payload = bounce.except("type", "status", "bounce_classification").merge(
      "event" => "spamreport", "sg_event_id" => "synthetic_complaint=", "timestamp" => 2.days.ago.to_i
    )
    recipient.update!(status: "uncertain")
    body = [payload].to_json

    perform_enqueued_jobs(only: ApplySendgridFeedbackJob) do
      post "/v1/webhooks/sendgrid", params: body, headers: headers_for(body)
      expect(response).to have_http_status(:accepted)
    end
    expect(subscriber.reload).to be_unsubscribed
    expect(subscriber.complained_at).to eq(Time.at(payload.fetch("timestamp")))
    expect(subscriber.bounced_at).to be_nil
    expect(workspace.events.where(event_type: "email_complaint", subscriber_id: subscriber.id).count).to eq(1)
  end

  it "ignores blocked delivery, policy rejects, missing identity, and an outdated recipient address" do
    body = [
      bounce.merge("type" => "blocked"),
      bounce.merge("status" => "5.7.1", "bounce_classification" => "Reputation"),
      bounce.except("smtp-id"),
      bounce.merge("email" => "unrelated@example.test")
    ].to_json
    perform_enqueued_jobs { post "/v1/webhooks/sendgrid", params: body, headers: headers_for(body) }
    expect(response).to have_http_status(:accepted)
    expect(subscriber.reload).to be_active
    expect(workspace.events).to be_empty

    body = [bounce].to_json
    subscriber.update!(email: "replacement@example.test")
    perform_enqueued_jobs { post "/v1/webhooks/sendgrid", params: body, headers: headers_for(body) }
    expect(subscriber.reload).to be_active
    expect(workspace.events).to be_empty
  end

  it "accepts retry signatures within 24 hours and rejects stale, future, or unsigned requests" do
    body = [bounce].to_json
    post "/v1/webhooks/sendgrid", params: body, headers: headers_for(body, 24.hours.ago.to_i.to_s)
    expect(response).to have_http_status(:accepted)

    [26.hours.ago, 6.minutes.from_now].each do |time|
      post "/v1/webhooks/sendgrid", params: body, headers: headers_for(body, time.to_i.to_s)
      expect(response).to have_http_status(:unauthorized)
    end
    post "/v1/webhooks/sendgrid", params: body, headers: { "CONTENT_TYPE" => "application/json" }
    expect(response).to have_http_status(:unauthorized)
    expect(enqueued_jobs.size).to eq(1)
  end

  it "returns 503 when Sidekiq cannot accept the normalized feedback" do
    body = [bounce].to_json
    allow(ApplySendgridFeedbackJob).to receive(:perform_later).and_return(false)
    post "/v1/webhooks/sendgrid", params: body, headers: headers_for(body)
    expect(response).to have_http_status(:service_unavailable)
    expect(subscriber.reload).to be_active
  end

  it "bounds incoming batches before signature work" do
    body = " " * Broadcasts::SendgridFeedback::MAX_BODY_BYTES + "[]"
    post "/v1/webhooks/sendgrid", params: body, headers: headers_for(body)
    expect(response.status).to eq(413)
    expect(enqueued_jobs).to be_empty
  end

  it "leaves the endpoint disabled without a provider verification key" do
    allow(ENV).to receive(:[]).with("SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY").and_return(nil)
    post "/v1/webhooks/sendgrid", params: "[]", headers: headers_for("[]")
    expect(response).to have_http_status(:not_found)
    expect(enqueued_jobs).to be_empty
  end

  def headers_for(body, time = timestamp)
    {
      "CONTENT_TYPE" => "application/json",
      "X-Twilio-Email-Event-Webhook-Timestamp" => time,
      "X-Twilio-Email-Event-Webhook-Signature" => Base64.strict_encode64(key.sign("SHA256", time + body))
    }
  end

  def outbound_recipient(workspace, subscriber)
    broadcast = workspace.broadcasts.create!(
      name: "Newsletter", subject: "Issue", document: { type: "doc", content: [] }
    )
    batch = BroadcastSendBatch.create!(workspace: workspace, broadcast: broadcast, status: "sent",
      audience: { type: "all_active" }, total_recipients: 1)
    recipient = batch.broadcast_recipients.create!(subscriber: subscriber, email: subscriber.email, status: "sent",
      delivered_at: Time.current)
    recipient.update!(provider_message_id: Broadcasts::MessageId.for(recipient, content: batch.approved_content))
    recipient
  end
end
