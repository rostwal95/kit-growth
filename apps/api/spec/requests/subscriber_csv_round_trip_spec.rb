# frozen_string_literal: true

require "rails_helper"
require "csv"

RSpec.describe "Subscriber CSV round trip", type: :request do
  it "keeps spreadsheet formulas escaped and restores only explicitly marked cells on import" do
    user = create_user
    source = Workspace.create!(name: "CSV source")
    destination = Workspace.create!(name: "CSV destination")
    add_membership(user: user, workspace: source)
    add_membership(user: user, workspace: destination)
    survivors = {
      "+reader@example.test" => "=1+1",
      "-reader@example.test" => " +example",
      "'+reader@example.test" => "'-literal"
    }
    survivors.each do |email, first_name|
      source.subscribers.create!(email: email, first_name: first_name)
    end

    get "/v1/subscribers/export", headers: bearer_headers(user: user, workspace: source)
    expect(response).to have_http_status(:ok)
    csv = response.body
    rows = CSV.parse(csv, headers: true)
    escaped = rows.find { |row| row["Escaped cells"] == "Email|First name" && row["First name"] == "'=1+1" }
    expect(escaped.fetch("Email")).to eq("'+reader@example.test")
    expect(rows.any? { |row| row["Escaped cells"].nil? && row["First name"] == "'-literal" }).to be(true)

    Tempfile.create(["subscriber-round-trip", ".csv"]) do |file|
      file.write(csv)
      file.flush
      upload = Rack::Test::UploadedFile.new(file.path, "text/csv")
      post "/v1/subscribers/import", params: { file: upload }, headers: bearer_headers(user: user, workspace: destination)
    end

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body.fetch("data")).to include("created" => 3, "invalid" => 0)
    expect(destination.subscribers.pluck(:email, :first_name).to_h).to eq(survivors)
  end
end
