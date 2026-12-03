# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Broadcast subscription removal", type: :request do
  include ActiveSupport::Testing::TimeHelpers

  let(:workspace) { Workspace.create!(name: "Newsletter workspace") }
  let(:subscriber) { workspace.subscribers.create!(email: "recipient@example.test") }
  let(:broadcast) do
    workspace.broadcasts.create!(name: "Newsletter", subject: "A newsletter",
      document: { "type" => "doc", "content" => [] })
  end
  let(:batch) do
    BroadcastSendBatch.create!(workspace: workspace, broadcast: broadcast, audience: { "type" => "all_active" },
      total_recipients: 1, status: "sent", created_at: Time.current)
  end
  let(:recipient) do
    batch.broadcast_recipients.create!(subscriber: subscriber, email: subscriber.email, status: "sent",
      delivered_at: Time.current, created_at: Time.current)
  end
  let(:url) do
    signed = Tracking::BroadcastUnsubscribe.link_for(recipient, endpoint: URI("https://example.test/v1/unsubscribe"))
    URI.parse(signed).request_uri
  end
  let(:one_click) { { "List-Unsubscribe" => "One-Click" } }

  it "renders a confirmation page and changes state only on deliberate POST" do
    get url
    expect(response).to have_http_status(:ok)
    expect(response.headers).to include("Cache-Control" => "private, no-store", "Referrer-Policy" => "no-referrer")
    expect(response.body).to include('method="post"', 'name="confirm"', "Unsubscribe from broadcasts")
    expect(response.body).not_to include(subscriber.email)
    expect(subscriber.reload).to be_active

    token = Rack::Utils.parse_query(URI.parse(url).query).fetch("token")
    post "/v1/unsubscribe", params: { token: token, confirm: "yes" }
    expect(response).to have_http_status(:ok)
    expect(subscriber.reload).to be_unsubscribed
  end

  it "accepts a signed one-click form, records the correct recipient, and replays without a second transition" do
    other = Workspace.create!(name: "Other workspace").subscribers.create!(email: subscriber.email)

    post url, params: "--proof\r\nContent-Disposition: form-data; name=\"List-Unsubscribe\"\r\n\r\nOne-Click\r\n--proof--\r\n",
      headers: { "CONTENT_TYPE" => "multipart/form-data; boundary=proof" }
    expect(response).to have_http_status(:no_content)
    expect(response.headers["Location"]).to be_nil
    post url, params: one_click
    expect(response).to have_http_status(:no_content)
    expect(subscriber.reload).to be_unsubscribed
    expect(other.reload).to be_active
    expect(workspace.events.where(event_type: "email_unsubscribe", content_id: broadcast.id).sole)
      .to have_attributes(subscriber_id: subscriber.id, source: "broadcast_unsubscribe")
  end

  it "rejects scanner GET, query-only POST, malformed/expired tokens and tokens for another purpose" do
    get "#{url}&List-Unsubscribe=One-Click"
    expect(response).to have_http_status(:ok)
    post "#{url}&List-Unsubscribe=One-Click", params: { confirm: "no" }
    expect(response).to have_http_status(:unprocessable_content)
    post "#{url}changed", params: one_click
    expect(response).to have_http_status(:unprocessable_content)
    token = recipient.signed_id(purpose: Tracking::BroadcastEngagement::PIXEL_PURPOSE)
    post "/v1/unsubscribe?token=#{token}", params: one_click
    expect(response).to have_http_status(:unprocessable_content)
    expired_token = recipient.signed_id(purpose: Tracking::BroadcastUnsubscribe::PURPOSE, expires_in: -1.second)
    post "/v1/unsubscribe?token=#{expired_token}", params: one_click
    expect(response).to have_http_status(:unprocessable_content)
    expect(subscriber.reload).to be_active
  end

  it "removes a subscription from an old message and accepts still-valid legacy links" do
    old_message = url
    legacy_token = recipient.signed_id(purpose: Tracking::BroadcastUnsubscribe::PURPOSE, expires_in: 90.days)
    get "/v1/unsubscribe?token=#{legacy_token}"
    expect(response).to have_http_status(:ok)

    travel 1.year do
      post old_message, params: one_click
      expect(response).to have_http_status(:no_content)
      expect(subscriber.reload).to be_unsubscribed
    end
  end

  it "does not let an old message unsubscribe a new address or change an existing bounce" do
    url
    subscriber.update!(email: "new-address@example.test")
    post url, params: one_click
    expect(response).to have_http_status(:unprocessable_content)
    expect(subscriber.reload).to be_active

    subscriber.update!(email: recipient.email, status: "bounced")
    post url, params: one_click
    expect(response).to have_http_status(:no_content)
    expect(subscriber.reload).to be_bounced
  end

  it "adds a signed one-click header only with an HTTPS endpoint and configured downstream DKIM coverage" do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with("BROADCAST_UNSUBSCRIBE_URL").and_return("https://example.test/v1/unsubscribe")
    allow(ENV).to receive(:[]).with("BROADCAST_DKIM_ONE_CLICK_SIGNED").and_return("true")
    allow(ENV).to receive(:[]).with("BROADCAST_POSTAL_ADDRESS").and_return("Sender name <Sample>\nA synthetic test address")
    allow(ENV).to receive(:[]).with("MAILER_FROM").and_return("newsletter@sender.example.test")
    message = BroadcastMailer.broadcast_email(send_batch: batch, recipient: recipient, html: batch.approved_html).message
    expect(message["List-Unsubscribe-Post"].to_s).to eq("List-Unsubscribe=One-Click")
    link = message["List-Unsubscribe"].to_s.delete_prefix("<").delete_suffix(">")
    expect(link).to match(/\Ahttps:\/\/example\.test\/v1\/unsubscribe\?token=/)
    expect(message.body.decoded).to include("Sender name &lt;Sample&gt;<br>A synthetic test address", "Unsubscribe")
    expect(message.body.decoded.scan("A synthetic test address").length).to eq(1)
    expect(message.header.fields.map(&:name)).not_to include("X-Kit-Workspace-ID", "X-Kit-Subscriber-ID")
    expect(message.message_id).to match(/\Abroadcast-[0-9a-f]{64}@sender\.example\.test\z/)
    expect(message.message_id).not_to include(recipient.id)
    expect(batch.approved_html).to include("Sender name &lt;Sample&gt;<br>A synthetic test address")

    post URI.parse(link).request_uri, params: one_click
    expect(response).to have_http_status(:no_content)
    expect(subscriber.reload).to be_unsubscribed
  end
end
