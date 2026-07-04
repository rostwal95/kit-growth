# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Creator profiles", type: :request do
  let(:workspace) { Workspace.create!(name: "Creator Workspace", handle: "creator-workspace") }
  let(:owner) { create_user(email: "creator-owner@example.com") }

  before do
    add_membership(user: owner, workspace: workspace, role: "owner")
  end

  it "updates supported nested profile fields and discards unknown keys" do
    patch "/v1/creator_profile", params: {
      profile: {
        displayName: "The Sunday Dispatch",
        unexpected: "discard me",
        links: [
          {
            id: "link-1",
            title: "Read the archive",
            url: "https://example.test/archive",
            isEnabled: true,
            unsafe: "discard me"
          }
        ],
        design: {
          accentColor: "#00527d",
          customCss: ".profile { max-width: 64rem; }",
          unsafe: "discard me"
        }
      }
    }, headers: bearer_headers(user: owner, workspace: workspace), as: :json

    expect(response).to have_http_status(:ok)
    stored_profile = workspace.reload.profile
    expect(stored_profile).to include(
      "displayName" => "The Sunday Dispatch",
      "links" => [
        {
          "id" => "link-1",
          "title" => "Read the archive",
          "url" => "https://example.test/archive",
          "isEnabled" => true
        }
      ]
    )
    expect(stored_profile.dig("design", "accentColor")).to eq("#00527d")
    expect(stored_profile).not_to have_key("unexpected")
    expect(stored_profile.fetch("links").first).not_to have_key("unsafe")
    expect(stored_profile.fetch("design")).not_to have_key("unsafe")
  end
end
