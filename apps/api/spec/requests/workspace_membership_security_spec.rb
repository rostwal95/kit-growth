# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Workspace ownership", type: :request do
  let(:workspace) { Workspace.create!(name: "Ownership fixture") }
  let(:owner) { create_user }
  let!(:ownership) { add_membership(user: owner, workspace: workspace) }
  let(:admin) { create_user }
  let!(:administration) { add_membership(user: admin, workspace: workspace, role: "admin") }
  let(:owner_headers) { bearer_headers(user: owner, workspace: workspace) }
  let(:admin_headers) { bearer_headers(user: admin, workspace: workspace) }
  let(:path) { "/v1/workspaces/#{workspace.id}/memberships" }

  it "allows admins to manage members and reserves all ownership changes for owners" do
    post path, params: { email: "new-owner@example.test", role: "owner" }, headers: admin_headers, as: :json
    expect(response).to have_http_status(:forbidden)
    expect(User.exists?(email: "new-owner@example.test")).to be(false)

    patch "#{path}/#{administration.id}", params: { role: "owner" }, headers: admin_headers, as: :json
    expect(response).to have_http_status(:forbidden)

    post path, params: { user_id: owner.id, role: "member" }, headers: admin_headers, as: :json
    expect(response).to have_http_status(:forbidden)

    patch "#{path}/#{ownership.id}", params: { role: "member" }, headers: admin_headers, as: :json
    expect(response).to have_http_status(:forbidden)

    delete "#{path}/#{ownership.id}", headers: admin_headers
    expect(response).to have_http_status(:forbidden)
    expect(ownership.reload.role).to eq("owner")

    post path, params: { email: "new-member@example.test" }, headers: admin_headers, as: :json
    expect(response).to have_http_status(:created)
  end

  it "keeps the last owner through grants, demotions, upserts, and deletes" do
    post path, params: { user_id: owner.id, role: "admin" }, headers: owner_headers, as: :json
    expect(response).to have_http_status(:unprocessable_content)
    expect(response.parsed_body.dig("error", "code")).to eq("last_owner")

    patch "#{path}/#{ownership.id}", params: { role: "member" }, headers: owner_headers, as: :json
    expect(response).to have_http_status(:unprocessable_content)

    delete "#{path}/#{ownership.id}", headers: owner_headers
    expect(response).to have_http_status(:unprocessable_content)
    expect(ownership.reload.role).to eq("owner")

    patch "#{path}/#{administration.id}", params: { role: "owner" }, headers: owner_headers, as: :json
    expect(response).to have_http_status(:ok)

    delete "#{path}/#{ownership.id}", headers: owner_headers
    expect(response).to have_http_status(:no_content)
    expect(workspace.workspace_memberships.where(role: "owner")).to contain_exactly(administration.reload)
  end
end
