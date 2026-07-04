# frozen_string_literal: true

require "rails_helper"

RSpec.describe "API authorization", type: :request do
  let(:workspace) { Workspace.create!(name: "Authorized Workspace", handle: "authorized-workspace") }
  let(:other_workspace) { Workspace.create!(name: "Other Workspace", handle: "other-workspace") }
  let(:owner) { create_user(email: "owner@example.com") }
  let(:outsider) { create_user(email: "outsider@example.com") }

  before do
    add_membership(user: owner, workspace: workspace, role: "owner")
    add_membership(user: outsider, workspace: other_workspace, role: "owner")
  end

  it "rejects missing, invalid, and legacy identity-only credentials" do
    get "/v1/dashboard", headers: { "X-Workspace-ID" => workspace.id }
    expect(response).to have_http_status(:unauthorized)

    get "/v1/dashboard", headers: {
      "Authorization" => "Bearer invalid-token",
      "X-Workspace-ID" => workspace.id
    }
    expect(response).to have_http_status(:unauthorized)

    get "/v1/dashboard", headers: {
      "X-User-ID" => owner.id,
      "X-Workspace-ID" => workspace.id
    }
    expect(response).to have_http_status(:unauthorized)
  end

  it "rejects a valid user outside the requested workspace" do
    get "/v1/dashboard", headers: bearer_headers(user: outsider, workspace: workspace)

    expect(response).to have_http_status(:forbidden)
    expect(response.parsed_body.dig("error", "code")).to eq("workspace_access_denied")
  end

  it "allows a member to read their workspace" do
    get "/v1/dashboard", headers: bearer_headers(user: owner, workspace: workspace)

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig("data", "workspace", "id")).to eq(workspace.id)
  end

  it "does not allow user enumeration" do
    get "/v1/users/#{outsider.id}", headers: bearer_headers(user: owner)

    expect(response).to have_http_status(:forbidden)
    expect(response.parsed_body.dig("error", "code")).to eq("user_access_denied")
  end

  it "issues and revokes an API session" do
    post "/v1/sessions", params: { email: owner.email, password: "password123" }, as: :json
    expect(response).to have_http_status(:ok)
    token = response.parsed_body.dig("data", "access_token")
    expect(token).to be_present

    auth = { "Authorization" => "Bearer #{token}" }
    get "/v1/current_user", headers: auth
    expect(response).to have_http_status(:ok)

    post "/v1/auth/logout", headers: auth
    expect(response).to have_http_status(:no_content)

    get "/v1/current_user", headers: auth
    expect(response).to have_http_status(:unauthorized)
  end

  it "keeps explicitly public profile reads available without credentials" do
    get "/v1/public/creator_profiles/#{workspace.handle}"

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig("data", "workspace_id")).to eq(workspace.id)
  end

  it "requires admin membership to change workspace members" do
    member = create_user(email: "member@example.com")
    add_membership(user: member, workspace: workspace, role: "member")

    post "/v1/workspaces/#{workspace.id}/memberships", params: {
      email: "invitee@example.com",
      role: "member"
    }, headers: bearer_headers(user: member, workspace: workspace), as: :json

    expect(response).to have_http_status(:forbidden)
    expect(response.parsed_body.dig("error", "code")).to eq("workspace_admin_required")
  end
end
