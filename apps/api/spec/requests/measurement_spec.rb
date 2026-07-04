# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Measurement contracts", type: :request do
  let(:workspace) { Workspace.create!(name: "Request Workspace") }
  let(:user) { create_user }
  let(:headers) do
    add_membership(user: user, workspace: workspace)
    bearer_headers(user: user, workspace: workspace)
  end

  around do |example|
    previous_adapter = ActiveJob::Base.queue_adapter
    ActiveJob::Base.queue_adapter = :test
    example.run
  ensure
    ActiveJob::Base.queue_adapter = previous_adapter
  end

  it "publishes the metric contracts" do
    get "/v1/metric_contracts", headers: headers

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.fetch("data")).to include(
      include("key" => "activation.capture_published_24h", "version" => 1)
    )
  end

  it "publishes a fail-closed experiment gate" do
    get "/v1/growth/data-quality", headers: headers

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.fetch("data")).to include(
      "status" => "not_ready",
      "ready_for_experiments" => false,
      "reasons" => include("no_events_observed")
    )
  end

  it "validates the event contract before enqueueing" do
    post "/v1/events", params: {
      event_id: SecureRandom.uuid,
      event_name: "made_up_event",
      occurred_at: Time.current.iso8601,
      properties: {}
    }, headers: headers, as: :json

    expect(response).to have_http_status(:unprocessable_content)
    expect(response.parsed_body.dig("error", "code")).to eq("unknown_event")
  end

  it "accepts a complete registered envelope" do
    event_id = SecureRandom.uuid

    post "/v1/events", params: {
      event_id: event_id,
      event_name: "profile_view",
      occurred_at: Time.current.iso8601,
      source: "request_spec",
      properties: {}
    }, headers: headers, as: :json

    expect(response).to have_http_status(:accepted)
    expect(response.parsed_body).to include("status" => "queued", "event_id" => event_id)
  end
end
