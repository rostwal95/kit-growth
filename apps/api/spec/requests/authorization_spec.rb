# frozen_string_literal: true

require "rails_helper"

RSpec.describe "API authorization", type: :request do
  let(:workspace) { Workspace.create!(name: "Authorized Workspace", handle: "authorized-workspace") }
  let(:other_workspace) { Workspace.create!(name: "Other Workspace", handle: "other-workspace") }
  let(:owner) { create_user(email: "owner@example.com") }
  let(:outsider) { create_user(email: "outsider@example.com") }
  let(:member) { create_user }
  let(:admin) { create_user }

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
    add_membership(user: member, workspace: workspace, role: "member")
    get "/v1/dashboard", headers: bearer_headers(user: member, workspace: workspace)

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig("data", "workspace", "id")).to eq(workspace.id)
  end

  it "does not allow user enumeration" do
    get "/v1/users/#{outsider.id}", headers: bearer_headers(user: owner)

    expect(response).to have_http_status(:forbidden)
    expect(response.parsed_body.dig("error", "code")).to eq("user_access_denied")
  end

  it "returns the same JSON response for another workspace and an unknown one" do
    auth = bearer_headers(user: owner)
    [other_workspace.id, SecureRandom.uuid].each do |id|
      get "/v1/workspaces/#{id}", headers: auth

      expect(response).to have_http_status(:not_found)
      expect(response.parsed_body).to eq("error" => { "code" => "not_found", "message" => "Workspace not found" })
    end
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
    profile = response.parsed_body.fetch("data")
    expect(profile).to include("handle" => workspace.handle, "name" => workspace.name)
    expect(profile.fetch("profile")).to include("displayName" => "Creator Profile")
    expect(profile).not_to have_key("workspace_id")
  end

  it "requires admin membership to change workspace members" do
    add_membership(user: member, workspace: workspace, role: "member")

    post "/v1/workspaces/#{workspace.id}/memberships", params: {
      email: "invitee@example.com",
      role: "member"
    }, headers: bearer_headers(user: member, workspace: workspace), as: :json

    expect(response).to have_http_status(:forbidden)
    expect(response.parsed_body.dig("error", "code")).to eq("workspace_admin_required")
  end

  it "rejects member deletion and resubscribe requests without mutating the subscriber" do
    add_membership(user: member, workspace: workspace, role: "member")
    headers = bearer_headers(user: member, workspace: workspace)
    subscriber = workspace.subscribers.create!(email: "suppressed@example.test", status: "unsubscribed")

    delete "/v1/subscribers/#{subscriber.id}", headers: headers
    expect(response).to have_http_status(:forbidden)
    expect(response.parsed_body.dig("error", "code")).to eq("workspace_admin_required")

    %w[delete resubscribe].each do |action|
      post "/v1/subscribers/bulk", params: { bulk_action: action, subscriber_ids: [subscriber.id] }, headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      expect(response.parsed_body.dig("error", "code")).to eq("workspace_admin_required")
    end

    expect(subscriber.reload).to be_unsubscribed
    expect(subscriber.confirmation_requested_at).to be_nil
  end

  it "limits admin bulk deletion to 500 IDs and scopes deletion to the current workspace" do
    add_membership(user: admin, workspace: workspace, role: "admin")
    headers = bearer_headers(user: admin, workspace: workspace)
    first = workspace.subscribers.create!(email: "first@example.test")
    second = workspace.subscribers.create!(email: "second@example.test")
    foreign = other_workspace.subscribers.create!(email: "outside@example.test")
    ids = [first.id, foreign.id] + Array.new(498) { SecureRandom.uuid }

    post "/v1/subscribers/bulk", params: { bulk_action: "delete", subscriber_ids: ids + [second.id] }, headers: headers, as: :json
    expect(response).to have_http_status(:bad_request)
    expect(response.parsed_body.dig("error", "code")).to eq("too_many_subscribers")
    expect(workspace.subscribers).to contain_exactly(first, second)

    post "/v1/subscribers/bulk", params: { bulk_action: "delete", subscriber_ids: ids }, headers: headers, as: :json
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.dig("data", "deleted")).to eq(1)
    expect(workspace.subscribers.reload).to contain_exactly(second)

    delete "/v1/subscribers/#{second.id}", headers: headers
    expect(response).to have_http_status(:no_content)
    expect(workspace.subscribers.reload).to be_empty
    expect(other_workspace.subscribers.reload).to contain_exactly(foreign)
  end
end
