# frozen_string_literal: true

require "rails_helper"
require "tempfile"

RSpec.describe "Public content and submission boundaries", type: :request do
  let(:workspace) { Workspace.create!(name: "Public impact", handle: "public-impact") }
  let(:other_workspace) { Workspace.create!(name: "Public impact two") }
  let(:document) { { "type" => "doc", "content" => [] } }

  it "keeps same-slug publications distinct and binds the historic URL to its original record" do
    first = workspace.landing_pages.create!(name: "Shared", document: document, status: "published")
    first.update!(legacy_public_slug: first.slug)
    second = other_workspace.landing_pages.create!(name: "Shared", document: document, status: "published")
    expect(second.slug).to eq(first.slug)

    get "/v1/public/landing_pages/shared"
    expect(response.parsed_body.fetch("data")).to include("id" => first.id, "public_url" => first.public_url)

    get "/v1/public/landing_pages/~#{second.id}"
    expect(response.parsed_body.fetch("data")).to include("id" => second.id, "public_url" => second.public_url)
    expect(response.parsed_body.fetch("data")).not_to have_key("workspace_id")

    first.update!(slug: "renamed", status: "draft")
    get "/v1/public/landing_pages/shared"
    expect(response).to have_http_status(:not_found)
    get "/v1/public/landing_pages/~#{first.id}"
    expect(response).to have_http_status(:not_found)

    first.destroy!
    get "/v1/public/landing_pages/shared"
    expect(response).to have_http_status(:not_found)
  end

  it "serves only structured rendering settings for published captures and profiles" do
    settings = {
      "styles" => { "cardColor" => "#abc123", "customCss" => "legacy styles" },
      "advanced" => { "customHeaderCode" => "legacy embed", "returnVisitorMessage" => "Welcome again",
        "sendSubscriberDataToThankYou" => true }
    }
    form = workspace.forms.create!(name: "Public form", document: document, status: "published",
      display_mode: "inline", settings: settings)
    landing = workspace.landing_pages.create!(name: "Public page", document: document, status: "published", settings: settings)

    ["/v1/public/forms/#{form.id}", "/v1/public/landing_pages/~#{landing.id}"].each do |path|
      get path
      expect(response).to have_http_status(:ok)
      body = response.parsed_body.fetch("data")
      expect(body).not_to have_key("workspace_id")
      expect(body.fetch("settings")).to include(
        "styles" => { "cardColor" => "#abc123" },
        "advanced" => { "returnVisitorMessage" => "Welcome again" }
      )
    end

    workspace.update!(profile: { "design" => { "customCss" => "legacy styles", "backgroundColor" => "#abc123" } })
    get "/v1/public/creator_profiles/#{workspace.handle}"
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.fetch("data")).not_to have_key("workspace_id")
    expect(response.parsed_body.dig("data", "profile", "design")).to include("backgroundColor" => "#abc123")
    expect(response.parsed_body.dig("data", "profile", "design")).not_to have_key("customCss")
    expect(workspace.events.where(event_type: "profile_view").count).to eq(1)
  end

  it "accepts configured fields once and preserves existing subscriber data when restarting consent" do
    tag = workspace.tags.create!(name: "Public topic")
    private_tag = workspace.tags.create!(name: "Private topic")
    fields = [{ type: "first_name" }, { type: "custom", key: "company" }, { type: "tags", tagIds: [tag.id] }]
    form = workspace.forms.create!(name: "Public form", document: document, status: "published", display_mode: "inline",
      settings: { editor: { content: { form: { fields: fields } } } })
    path = "/v1/forms/#{form.id}/submissions"
    email = "new-reader-#{SecureRandom.hex(8)}@example.test"

    post path, params: {
      email: email,
      first_name: "Reader",
      last_name: "Ignored",
      custom_fields: { company: "Dispatch", unconfigured: "Ignored" },
      tag_ids: [tag.id, private_tag.id],
      occurred_at: 3.days.ago.iso8601
    }, as: :json

    expect(response).to have_http_status(:accepted)
    expect(response.parsed_body.fetch("data").keys).to contain_exactly("form_id", "id")
    subscriber = workspace.subscribers.find_by!(email: email)
    expect(subscriber).to have_attributes(first_name: "Reader", last_name: nil, custom_fields: { "company" => "Dispatch" })
    expect(subscriber.tags).to be_empty
    expect(form.form_submissions.sole.occurred_at).to be_within(1.minute).of(Time.current)

    post "/v1/public/subscribers/confirm", params: { token: Captures::Consent.issue(subscriber) }
    expect(response).to have_http_status(:ok)
    expect(subscriber.tags.reload).to contain_exactly(tag)

    subscriber.update!(status: "unsubscribed")
    expect do
      post path, params: {
        email: email, first_name: "Changed", custom_fields: { company: "Changed" }, tag_ids: [private_tag.id]
      }, as: :json
    end.not_to change(FormSubmission, :count)
    expect(response).to have_http_status(:accepted)
    expect(subscriber.reload).to have_attributes(status: "pending_confirmation", first_name: "Reader", custom_fields: { "company" => "Dispatch" })
    expect(subscriber.tags).to contain_exactly(tag)
    expect(workspace.daily_rollups.find_by!(metric: "content_subscribers").value).to eq(1)
  end

  it "accepts a public landing opt-in under the published record's workspace only" do
    landing = workspace.landing_pages.create!(name: "Public page", document: document, status: "published")
    path = "/v1/landing_pages/#{landing.id}/submissions"
    expect do
      post path, params: { email: "reader@example.test", workspace_id: other_workspace.id }, as: :json
    end.to change { landing.form_submissions.count }.by(1)
    expect(response).to have_http_status(:accepted)
    expect(landing.form_submissions.sole.workspace_id).to eq(workspace.id)
    expect(other_workspace.subscribers).to be_empty

    landing.update!(status: "draft")
    post path, params: { email: "different@example.test" }, as: :json
    expect(response).to have_http_status(:not_found)
  end

  it "makes uploads with active document formats download as attachments" do
    owner = create_user
    add_membership(user: owner, workspace: workspace)
    headers = bearer_headers(user: owner, workspace: workspace)

    Tempfile.create(["fixture-attachment", ".html"]) do |file|
      file.write("<!doctype html><title>Fixture upload</title>")
      file.flush
      upload = Rack::Test::UploadedFile.new(file.path, "image/png")
      post "/v1/media_assets", params: { file: upload }, headers: headers
      expect(response).to have_http_status(:created)
      asset = response.parsed_body.fetch("data")

      begin
        get asset.fetch("url")
        expect(response).to have_http_status(:ok)
        expect(response.media_type).to eq("application/octet-stream")
        expect(response.headers.fetch("Content-Disposition")).to start_with("attachment")
        expect(response.headers.fetch("X-Content-Type-Options")).to eq("nosniff")
      ensure
        delete "/v1/media_assets/#{asset.fetch('id')}", headers: headers
      end
    end
  end
end
