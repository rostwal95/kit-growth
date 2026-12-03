# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Fixture connection credentials", type: :request do
  let(:workspace) { Workspace.create!(name: "Connection fixture") }
  let(:user) { create_user }
  let(:headers) { bearer_headers(user: user, workspace: workspace) }
  let(:path) { "/v1/integrations/stripe/connect" }

  before { add_membership(user: user, workspace: workspace) }

  it "rejects credential and metadata input without storing it" do
    [
      { integration: { credentials: { api_key: "sample-key" } } },
      { credentials: { api_key: "sample-key" } },
      { integration: { meta: { private_setting: "sample-metadata" } } },
      { integration: "invalid" }
    ].each do |payload|
      expect do
        post path, params: payload, as: :json, headers: headers
      end.not_to change(workspace.integrations, :count)
      expect(response).to have_http_status(:bad_request)
      expect(response.parsed_body.dig("error", "code")).to eq("fixture_parameters_unsupported")
    end
    filter = ActiveSupport::ParameterFilter.new(Rails.application.config.filter_parameters)
    expect(filter.filter({ "credentials" => { "access" => "sample-key" }, "api_key" => "sample-key" })).to eq(
      { "credentials" => "[FILTERED]", "api_key" => "[FILTERED]" }
    )
  end

  it "connects once through fixture mode and ignores previously stored credentials and metadata" do
    post path, headers: headers
    expect(response).to have_http_status(:ok)
    integration = workspace.integrations.sole
    expect(integration).to have_attributes(credentials: {}, meta: {})

    integration.update!(credentials: { "private_key" => "sample-key" }, meta: { "hidden" => "sample-metadata" })
    expect do
      post path, headers: headers
    end.not_to change(workspace.integrations, :count)
    expect(response).to have_http_status(:ok)

    get "/v1/integrations", headers: headers
    expect(response.parsed_body.fetch("data").sole).to include(
      "id" => integration.id, "status" => "connected", "meta" => { "simulated" => true, "external_requests" => false }
    )
    expect(response.body).not_to include("sample-key", "sample-metadata")
  end

  it "allows members to read integrations while protecting connection changes" do
    workspace.workspace_memberships.find_by!(user: user).update!(role: "member")
    integration = workspace.integrations.create!(provider: "sample")

    get "/v1/integrations", headers: headers
    expect(response).to have_http_status(:ok)
    post path, headers: headers
    expect(response).to have_http_status(:forbidden)
    delete "/v1/integrations/#{integration.id}", headers: headers
    expect(response).to have_http_status(:forbidden)
    expect(workspace.integrations.sole).to eq(integration)
  end
end
