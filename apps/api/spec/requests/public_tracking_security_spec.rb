# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Scoped public tracking", type: :request do
  include ActiveJob::TestHelper
  include ActiveSupport::Testing::TimeHelpers

  let(:workspace) { Workspace.create!(name: "Tracking workspace") }
  let(:other_workspace) { Workspace.create!(name: "Other tracking workspace") }
  let(:broadcast) do
    workspace.broadcasts.create!(name: "Issue", subject: "Issue", document: { "type" => "doc", "content" => [] })
  end
  let(:subscriber) { workspace.subscribers.create!(email: "reader@example.test") }
  let(:recipient) do
    batch = BroadcastSendBatch.create!(broadcast: broadcast, workspace: workspace, audience: { type: "all_active" },
      status: "sent", total_recipients: 1)
    batch.broadcast_recipients.create!(subscriber: subscriber, email: subscriber.email, status: "sent", delivered_at: Time.current)
  end

  it "accepts a signed open once and derives event attribution from the sent recipient" do
    pixel = URI(Tracking::BroadcastEngagement.pixel_url(recipient))
    token = URI.decode_www_form(pixel.query).to_h.fetch("token")

    observed_at = Time.current.change(usec: 0)
    travel_to observed_at do
      expect do
        get pixel.path, params: { token: token, workspace_id: other_workspace.id, event_type: "email_click" }
      end.to have_enqueued_job(RecordBroadcastOpenJob).with(recipient_id: recipient.id, occurred_at: observed_at).once
      expect(response).to have_http_status(:ok)
      expect(response.media_type).to eq("image/gif")
      expect(response.headers["Cache-Control"]).to include("no-store")
      expect(workspace.events).to be_empty
    end

    travel_to observed_at + 3.seconds do
      get pixel.path, params: { token: token }
      expect(response).to have_http_status(:ok)
    end
    perform_enqueued_jobs(only: RecordBroadcastOpenJob)

    event = workspace.events.where(event_type: "email_open").sole
    expect(event).to have_attributes(content_id: broadcast.id, subscriber_id: subscriber.id, source: "pixel", occurred_at: observed_at)
    expect(other_workspace.events).to be_empty
    expect(workspace.daily_rollups.where(metric: "broadcast_opens").sole.value).to eq(1)
    expect(subscriber.reload.last_opened_at).to eq(observed_at)
    expect(subscriber.last_clicked_at).to be_nil
  end

  it "rechecks recipient status when queued work runs" do
    pixel = URI(Tracking::BroadcastEngagement.pixel_url(recipient))
    get "#{pixel.path}?#{pixel.query}"
    expect(response).to have_http_status(:ok)
    recipient.update!(status: "queued")

    expect { perform_enqueued_jobs(only: RecordBroadcastOpenJob) }.not_to change(Event, :count)
    expect(subscriber.reload.last_opened_at).to be_nil
  end

  it "reports queue failure without claiming a successful tracking response" do
    pixel = URI(Tracking::BroadcastEngagement.pixel_url(recipient))
    allow(RecordBroadcastOpenJob).to receive(:perform_later).and_return(false)

    expect { get "#{pixel.path}?#{pixel.query}" }.not_to change(Event, :count)
    expect(response).to have_http_status(:service_unavailable)
    expect(response.headers["Cache-Control"]).to include("no-store")
  end

  it "declines unsigned, expired, and unsent tracking references without recording events" do
    expired = recipient.signed_id(purpose: Tracking::BroadcastEngagement::PIXEL_PURPOSE, expires_in: -1.second)
    expect do
      get "/v1/pixel.gif", params: { workspace_id: workspace.id, event_type: "email_open" }
    end.not_to change(Event, :count)
    expect(response).to have_http_status(:forbidden)

    get "/v1/pixel.gif", params: { token: expired }
    expect(response).to have_http_status(:forbidden)

    recipient.update!(status: "queued")
    token = recipient.signed_id(purpose: Tracking::BroadcastEngagement::PIXEL_PURPOSE, expires_in: 1.day)
    get "/v1/pixel.gif", params: { token: token }
    expect(response).to have_http_status(:forbidden)
    expect(workspace.events).to be_empty
  end

  it "requires a matching workspace and owner to send redacted local mail fixtures" do
    params = { event: "click", recipient_id: recipient.id, payload: { fixture: "unretained" } }
    post "/v1/webhooks/mailpit", params: params, as: :json
    expect(response).to have_http_status(:unauthorized)

    owner = create_user
    add_membership(user: owner, workspace: other_workspace)
    expect do
      post "/v1/webhooks/mailpit", params: params, headers: bearer_headers(user: owner, workspace: other_workspace), as: :json
    end.not_to change(Event, :count)
    expect(response).to have_http_status(:accepted)

    add_membership(user: owner, workspace: workspace)
    2.times do
      post "/v1/webhooks/mailpit", params: params, headers: bearer_headers(user: owner, workspace: workspace), as: :json
      expect(response).to have_http_status(:accepted)
    end
    event = workspace.events.where(event_type: "email_click").sole
    expect(event).to have_attributes(properties: {}, source: "mailpit_fixture")
    expect(subscriber.reload.last_clicked_at).to eq(event.occurred_at)
  end
end
