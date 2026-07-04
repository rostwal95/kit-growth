# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Growth Command Center API", type: :request do
  let(:now) { Time.current }
  let(:workspace) { create_eligible_workspace(at: now - 5.minutes) }
  let(:user) { create_user }
  let(:headers) do
    add_membership(user: user, workspace: workspace)
    bearer_headers(user: user, workspace: workspace)
  end
  let!(:experiment) { create_experiment(at: now).first }

  it "returns a traceable, range-aware command center" do
    get "/v1/growth/command-center", params: { scenario: "new_creator", range: "7d" }, headers: headers

    expect(response).to have_http_status(:ok)
    data = response.parsed_body.fetch("data")
    expect(data.dig("meta", "scenario")).to eq("new_creator")
    expect(data.dig("meta", "range")).to eq("7d")
    expect(data.dig("overview", "eligible_workspaces")).to eq(30)
    published = data.fetch("funnel").find { |stage| stage.fetch("key") == "capture_published" }
    expect(published).to include(
      "metric_contract_key" => "activation.capture_published_24h",
      "source_events" => %w[workspace_created capture_published]
    )
    expect(data.dig("data_quality", "ready_for_experiments")).to be(true)
  end

  it "serves focused funnel, cohort, opportunity, and readout APIs" do
    {
      "/v1/growth/funnel" => "Workspace created",
      "/v1/growth/cohorts" => "Week of Jun 15",
      "/v1/growth/opportunities" => "Help more creators publish a first capture"
    }.each do |path, expected|
      get path, params: { scenario: "new_creator" }, headers: headers
      expect(response).to have_http_status(:ok)
      expect(response.body).to include(expected)
    end

    get "/v1/growth/readouts", params: { scenario: "new_creator" }, headers: headers
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig("meta", "current", "status")).to eq("insufficient_evidence")
  end

  it "rejects invalid filters without falling back to misleading data" do
    get "/v1/growth/command-center", params: { scenario: "fictional", range: "1y" }, headers: headers

    expect(response).to have_http_status(:unprocessable_content)
    expect(response.parsed_body.dig("error", "code")).to eq("invalid_growth_query")
  end
end
