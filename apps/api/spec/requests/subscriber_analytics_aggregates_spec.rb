# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Subscriber analytics aggregates", type: :request do
  it "keeps daily engagement, distinct subscribers, and signed refund metrics separate" do
    user = create_user
    workspace = Workspace.create!(name: "Subscriber analytics")
    add_membership(user: user, workspace: workspace)
    first_day = Time.utc(2026, 7, 1, 12)
    second_day = first_day + 1.day
    reader = workspace.subscribers.create!(email: "reader@example.test", created_at: first_day)
    workspace.subscribers.create!(email: "survey@example.test", status: "unsubscribed",
      custom_fields: { "unsubscribe_reason" => "A fixture response" }, created_at: first_day)
    product = workspace.products.create!(name: "Sample download")
    workspace.purchases.create!(product: product, subscriber: reader, amount_cents: 1200, currency: "USD", occurred_at: first_day)
    workspace.purchases.create!(product: product, subscriber: reader, amount_cents: -400, currency: "USD", occurred_at: second_day)
    workspace.purchases.create!(product: product, amount_cents: 600, currency: "USD", occurred_at: second_day)

    [%w[email_open email_click], %w[email_click]].zip([first_day, second_day]).each do |types, timestamp|
      types.each do |type|
        IngestEventJob.perform_now(event_id: SecureRandom.uuid, event_name: type, workspace_id: workspace.id,
          subscriber_id: reader.id, occurred_at: timestamp)
      end
    end

    get "/v1/subscribers/analytics", params: { start: first_day.to_date.iso8601, end: second_day.to_date.iso8601 },
      headers: bearer_headers(user: user, workspace: workspace)

    expect(response).to have_http_status(:ok)
    data = response.parsed_body.fetch("data")
    expect(data.fetch("series")).to contain_exactly(
      hash_including("day" => "2026-07-01", "opens" => 1, "clicks" => 1, "purchases" => 1, "revenue_cents" => 1200),
      hash_including("day" => "2026-07-02", "opens" => 0, "clicks" => 1, "purchases" => 2, "revenue_cents" => 200)
    )
    expect(data.fetch("totals")).to include("opens" => 1, "clicks" => 2, "engaged_subscribers" => 1,
      "survey_responses" => 1, "never_engaged" => 1, "customers" => 1, "purchases" => 3,
      "revenue_cents" => 1400, "refunds" => 1, "refunded_cents" => 400)
  end
end
