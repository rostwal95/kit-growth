# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Health", type: :request do
  it "returns the service status envelope" do
    allow(CassandraStore::Client).to receive(:session).and_raise(StandardError, "not configured in request spec")
    allow(Sidekiq).to receive(:redis).and_return("PONG")

    get "/health"

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to include(
      "status" => "degraded",
      "services" => include(
        "postgres" => include("ok" => true),
        "redis" => include("ok" => true),
        "cassandra" => include("ok" => false)
      )
    )
  end
end
