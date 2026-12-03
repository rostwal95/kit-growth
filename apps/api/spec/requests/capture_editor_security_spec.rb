# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Capture editor data boundaries", type: :request do
  let(:workspace) { Workspace.create!(name: "Editor fixture", handle: "editor-fixture") }
  let(:owner) { create_user }
  let(:headers) { bearer_headers(user: owner, workspace: workspace) }
  let(:document) { { "type" => "doc", "content" => [] } }
  let(:body) do
    '<p style="text-align: center" data-authoring="draft"><strong>Welcome</strong><img alt="legacy embed"><a href="https://example.test/">Read</a></p>'
  end
  let(:settings) do
    {
      "authoring" => { "privateNote" => "review draft" },
      "domain" => { "customDomain" => "private-setting.example.test" },
      "incentive" => {
        "body" => body, "fromAddress" => "private-sender@example.test",
        "button" => { "text" => "Join", "url" => "private destination" }
      },
      "editor" => {
        "blocks" => ["hero", "form"], "internal" => "review draft",
        "content" => {
          "hero" => { "headline" => "Public headline", "authoringComment" => "review draft" },
          "form" => { "fields" => [{ "id" => "name", "type" => "first_name", "label" => "Name", "required" => false, "internal" => "review draft" }] }
        }
      }
    }
  end

  before { add_membership(user: owner, workspace: workspace) }

  it "stores sanitized incentive HTML and keeps unsanitized legacy bodies out of authenticated reads" do
    paths = [
      ["/v1/forms", :forms, { display_mode: "inline" }],
      ["/v1/landing_pages", :landing_pages, {}]
    ]
    paths.each do |path, association, extra|
      post path, params: { name: "Security fixture", document: document, settings: settings }.merge(extra),
        headers: headers, as: :json
      expect(response).to have_http_status(:created)
      capture = workspace.public_send(association).sole
      safe_body = capture.settings.dig("incentive", "body")
      expect(safe_body).to include('<p align="center">', "<strong>Welcome</strong>", '<a href="https://example.test/">Read</a>')
      expect(safe_body).not_to include("data-authoring", "<img", "legacy embed")
      expect(capture.settings.dig("incentive", "fromAddress")).to eq("private-sender@example.test")

      capture.update!(settings: settings)
      get "#{path}/#{capture.id}", headers: headers
      expect(response).to have_http_status(:ok)
      expect(response.parsed_body.dig("data", "settings", "incentive", "body")).to eq(safe_body)

      patch "#{path}/#{capture.id}", params: { settings: settings }, headers: headers, as: :json
      expect(response).to have_http_status(:ok)
      expect(capture.reload.settings.dig("incentive", "body")).to eq(safe_body)
    end
  end

  it "serves rendering data while keeping capture and profile authoring fields private" do
    form = workspace.forms.create!(name: "Public form", display_mode: "inline", status: "published", document: document, settings: settings)
    page = workspace.landing_pages.create!(name: "Public page", status: "published", document: document, settings: settings)

    ["/v1/public/forms/#{form.id}", "/v1/public/landing_pages/~#{page.id}"].each do |path|
      get path
      expect(response).to have_http_status(:ok)
      expect(response.parsed_body.dig("data", "settings")).to eq(
        "incentive" => { "button" => { "text" => "Join" } },
        "editor" => {
          "blocks" => ["hero", "form"],
          "content" => {
            "hero" => { "headline" => "Public headline" },
            "form" => { "fields" => [{ "id" => "name", "type" => "first_name", "label" => "Name", "required" => false }] }
          }
        }
      )
    end

    workspace.update!(profile: {
      "signup" => { "redirectUrl" => "https://private-setting.example.test" },
      "design" => { "accentColor" => "#abc123", "internal" => "authoring only" },
      "links" => [
        { "id" => "1", "title" => "Public", "url" => "https://public.example.test", "internal" => "authoring only" },
        { "id" => "2", "url" => "https://private.example.test", "isEnabled" => false }
      ]
    })
    get "/v1/public/creator_profiles/#{workspace.handle}"
    expect(response).to have_http_status(:ok)
    profile = response.parsed_body.dig("data", "profile")
    expect(profile["links"]).to eq([{ "id" => "1", "title" => "Public", "url" => "https://public.example.test" }])
    expect(profile.dig("design", "accentColor")).to eq("#abc123")
    expect(profile.fetch("design")).not_to have_key("internal")
    expect(profile).not_to have_key("signup")
  end
end
