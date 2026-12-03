# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Signed broadcast clicks", type: :request do
  include ActiveJob::TestHelper
  include ActiveSupport::Testing::TimeHelpers

  let(:workspace) { Workspace.create!(name: "Click tracking fixture") }
  let(:subscriber) { workspace.subscribers.create!(email: "click@example.test") }
  let(:target) { "https://newsletter.example.test/article?issue=42&language=en#summary" }
  let(:broadcast) do
    workspace.broadcasts.create!(name: "Issue", subject: "Issue",
      document: {
        type: "doc", content: [{
          type: "paragraph", content: [
            { type: "text", text: "Article", marks: [{ type: "link", attrs: { href: target } }] },
            { type: "text", text: "Reply", marks: [{ type: "link", attrs: { href: "mailto:hello@example.test" } }] }
          ]
        }]
      })
  end
  let(:batch) do
    BroadcastSendBatch.create!(broadcast: broadcast, workspace: workspace, audience: { type: "all_active" },
      status: "sent", total_recipients: 1)
  end
  let(:recipient) do
    batch.broadcast_recipients.create!(subscriber: subscriber, email: subscriber.email, status: "sent", delivered_at: Time.current)
  end
  let(:links) do
    mail = BroadcastMailer.broadcast_email(send_batch: batch, recipient: recipient, html: batch.approved_html).message
    Nokogiri::HTML5(mail.body.decoded).css("a[href]").to_h { |anchor| [anchor.text, anchor["href"]] }
  end
  let(:click_url) { URI(links.fetch("Article")) }

  it "tracks the approved destination exactly and keeps the unsubscribe and mailto links intact" do
    expect(click_url.path).to eq("/v1/broadcast_click")
    expect(links.fetch("Unsubscribe")).to include("/v1/unsubscribe?")
    expect(links.fetch("Reply")).to eq("mailto:hello@example.test")
    expect(batch.approved_html).to include("https://newsletter.example.test/article")
    other_workspace = Workspace.create!(name: "Other click workspace")
    other = other_workspace.subscribers.create!(email: subscriber.email)
    now = Time.current.change(usec: 0)

    travel_to(now) do
      2.times do
        get "#{click_url.request_uri}&url=https://unapproved.example.test/&workspace_id=#{other_workspace.id}"
        expect(response).to have_http_status(:found)
        expect(response.headers).to include("Location" => target, "Referrer-Policy" => "no-referrer")
      end
      expect(subscriber.reload.last_clicked_at).to be_nil
      perform_enqueued_jobs(only: RecordBroadcastClickJob)
    end

    expect(workspace.events.where(event_type: "email_click").sole)
      .to have_attributes(content_id: broadcast.id, subscriber_id: subscriber.id, source: "click_link", occurred_at: now)
    expect(subscriber.reload.last_clicked_at).to eq(now)
    expect(other.reload.last_clicked_at).to be_nil
  end

  it "rejects unsigned, tampered and cross-purpose links" do
    get "/v1/broadcast_click", params: { url: target }
    expect(response).to have_http_status(:not_found)
    click = click_url
    get "#{click.request_uri}tampered"
    expect(response).to have_http_status(:not_found)
    pixel_token = recipient.signed_id(purpose: Tracking::BroadcastEngagement::PIXEL_PURPOSE)
    get "/v1/broadcast_click", params: { token: pixel_token }
    expect(response).to have_http_status(:not_found)
    expect(enqueued_jobs).to be_empty
  end

  it "keeps navigation available when analytics cannot be queued" do
    allow(RecordBroadcastClickJob).to receive(:perform_later).and_raise(ActiveJob::EnqueueError)

    get click_url.request_uri
    expect(response.headers["Location"]).to eq(target)
    expect(response).to have_http_status(:found)
  end

  it "keeps navigation available but never projects a click onto a changed address" do
    get click_url.request_uri
    subscriber.update!(email: "replacement@example.test")

    expect { perform_enqueued_jobs(only: RecordBroadcastClickJob) }.not_to change(Event, :count)
    get click_url.request_uri
    expect(response.headers["Location"]).to eq(target)
    expect(enqueued_jobs).to be_empty
  end
end
