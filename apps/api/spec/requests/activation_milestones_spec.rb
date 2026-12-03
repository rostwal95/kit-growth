# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Canonical activation milestones", type: :request do
  it "records both default and explicitly created workspaces using their database timestamp" do
    post "/v1/users", params: { email: "first-value@example.test", name: "First Value", password: "test-password" }, as: :json
    expect(response).to have_http_status(:created)
    user = User.find(response.parsed_body.fetch("id"))
    default = user.workspaces.first
    expect(default.events.find_by!(event_type: "workspace_created").occurred_at).to eq(default.created_at)

    post "/v1/workspaces", params: { name: "Second workspace" }, headers: bearer_headers(user: user, workspace: default), as: :json
    expect(response).to have_http_status(:created)
    explicit = user.workspaces.find(response.parsed_body.dig("data", "id"))
    expect(explicit.events.find_by!(event_type: "workspace_created").occurred_at).to eq(explicit.created_at)
    expect(user.ensure_default_workspace!.id).to eq(default.id)
    expect(default.events.where(event_type: "workspace_created").count).to eq(1)
  end

  it "records each capture’s first publication even without experiment assignment" do
    user = create_user
    workspace = user.ensure_default_workspace!
    headers = bearer_headers(user: user, workspace: workspace)
    document = { type: "doc", content: [] }

    post "/v1/forms", params: { name: "Published from create", status: "published", display_mode: "inline", document: document }, headers: headers, as: :json
    expect(response).to have_http_status(:created)
    form_id = response.parsed_body.dig("data", "id")
    event = workspace.events.find_by!(event_type: "capture_published", content_id: form_id)
    expect(event.experiment_id).to be_nil

    post "/v1/forms/#{form_id}/unpublish", headers: headers, as: :json
    post "/v1/forms/#{form_id}/publish", headers: headers, as: :json
    expect(response).to have_http_status(:ok)
    expect(workspace.events.where(event_type: "capture_published", content_id: form_id).pluck(:id)).to eq([event.id])

    post "/v1/landing_pages", params: { name: "Published from update", document: document }, headers: headers, as: :json
    expect(response).to have_http_status(:created)
    page_id = response.parsed_body.dig("data", "id")
    patch "/v1/landing_pages/#{page_id}", params: { status: "published" }, headers: headers, as: :json
    expect(response).to have_http_status(:ok)
    expect(workspace.events.where(event_type: "capture_published", content_id: page_id).count).to eq(1)
  end
end
