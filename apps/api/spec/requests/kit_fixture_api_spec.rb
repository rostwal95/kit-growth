# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Kit V4 fixture API", type: :request do
  let(:workspace) { Workspace.create!(name: "Fixture Workspace") }
  let(:user) { create_user }
  let(:headers) do
    add_membership(user: user, workspace: workspace)
    bearer_headers(user: user, workspace: workspace)
  end

  around do |example|
    previous_mode = ENV["KIT_API_MODE"]
    ENV["KIT_API_MODE"] = "fixture"
    example.run
  ensure
    ENV["KIT_API_MODE"] = previous_mode
  end

  it "returns the redacted account and endpoint inventory" do
    get "/v1/kit/account", headers: headers

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig("data", "account")).to include(
      "name" => "The Sunday Dispatch",
      "plan_type" => "creator"
    )
    expect(response.parsed_body.fetch("meta")).to include(
      "api_version" => "v4",
      "simulated" => true,
      "external_requests" => false
    )

    get "/v1/kit/endpoints", headers: headers
    expect(response.parsed_body.fetch("data").map { |endpoint| endpoint.fetch("path") }).to include(
      "/v4/account", "/v4/forms", "/v4/subscribers", "/v4/broadcasts"
    )
  end

  it "pages forward through forms with V4 cursor metadata" do
    get "/v1/kit/forms", params: { per_page: 2 }, headers: headers
    first = response.parsed_body
    expect(first.fetch("data").map { |form| form.fetch("id") }).to eq([51_004, 51_003])
    expect(first.dig("pagination", "has_next_page")).to be(true)

    get "/v1/kit/forms",
      params: { per_page: 2, after: first.dig("pagination", "end_cursor") },
      headers: headers
    expect(response.parsed_body.fetch("data").map { |form| form.fetch("id") }).to eq([51_002, 51_001])
    expect(response.parsed_body.dig("pagination", "has_previous_page")).to be(true)
  end

  it "exposes bounded retry evidence and the V4 error shape" do
    get "/v1/kit/subscribers", params: { simulate: "429_once" }, headers: headers
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig("meta", "attempts")).to eq(2)

    get "/v1/kit/broadcasts", params: { simulate: "429" }, headers: headers
    expect(response).to have_http_status(:too_many_requests)
    expect(response.parsed_body.fetch("errors")).to eq(["Kit rate limit reached"])
    expect(response.parsed_body.dig("meta", "attempts")).to eq(3)
    expect(response.parsed_body.dig("meta", "retry_after")).to be_nil
  end

  it "rejects malformed fixture payloads and invalid cursors safely" do
    get "/v1/kit/forms", params: { simulate: "malformed" }, headers: headers
    expect(response).to have_http_status(:bad_gateway)

    get "/v1/kit/forms", params: { after: "invalid" }, headers: headers
    expect(response).to have_http_status(:unprocessable_content)
    expect(response.parsed_body.fetch("errors")).to eq(["Invalid cursor"])
  end
end
