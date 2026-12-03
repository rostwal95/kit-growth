# frozen_string_literal: true

require "rails_helper"
require "csv"
require "timeout"

RSpec.describe "Subscriber write safety", type: :request do
  include ActiveSupport::Testing::TimeHelpers

  let(:workspace) { Workspace.create!(name: "Subscriber safety fixture") }
  let(:user) { create_user }
  let(:headers) { bearer_headers(user: user, workspace: workspace) }

  it "streams the newest records first and exports untrusted text as text cells" do
    add_membership(user: user, workspace: workspace)
    workspace.subscribers.create!(
      id: "00000000-0000-4000-8000-000000000001", email: "old@example.test", created_at: 2.days.ago
    )
    workspace.subscribers.create!(
      id: "00000000-0000-4000-8000-000000000002", email: "new@example.test", created_at: 1.day.ago,
      first_name: "=1+1", last_name: " +example"
    )

    get "/v1/subscribers/export", headers: headers

    expect(response).to have_http_status(:ok)
    expect(response.headers["Cache-Control"]).to include("no-store")
    expect(response.headers["X-Accel-Buffering"]).to eq("no")
    rows = CSV.parse(response.body, headers: true)
    expect(rows.map { |row| row["Email"] }).to eq(%w[new@example.test old@example.test])
    expect(rows.first.to_h).to include("First name" => "'=1+1", "Last name" => "' +example")
  end

  it "preserves unsubscribe and bounce dates when a creator later edits a subscriber" do
    add_membership(user: user, workspace: workspace)
    unsubscribed = workspace.subscribers.create!(email: "unsubscribed@example.test")
    bounced = workspace.subscribers.create!(email: "bounced@example.test")
    transition_day = 2.days.ago.to_date
    travel_to(transition_day.noon) do
      unsubscribed.update!(status: "unsubscribed")
      bounced.update!(status: "bounced")
    end
    unsubscribed.update!(first_name: "Updated")
    bounced.update!(first_name: "Updated")

    get "/v1/subscribers/analytics", params: { start: transition_day.iso8601, end: Date.current.iso8601 }, headers: headers

    expect(response).to have_http_status(:ok)
    series = response.parsed_body.dig("data", "series")
    expect(series.first).to include("unsubscribes" => 1, "bounces" => 1)
    expect(series.last).to include("unsubscribes" => 0, "bounces" => 0)
  end

  it "limits bulk operations and protects destructive writes from members" do
    add_membership(user: user, workspace: workspace, role: "member")
    subscriber = workspace.subscribers.create!(email: "member@example.test")

    delete "/v1/subscribers/#{subscriber.id}", headers: headers
    expect(response).to have_http_status(:forbidden)
    post "/v1/subscribers/bulk", params: { bulk_action: "delete", ids: [subscriber.id] }, headers: headers, as: :json
    expect(response).to have_http_status(:forbidden)
    post "/v1/subscribers/bulk", params: { bulk_action: "unsubscribe", ids: [subscriber.id] * 501 }, headers: headers, as: :json
    expect(response).to have_http_status(:bad_request)
    expect(subscriber.reload).to be_active
  end

  it "makes repeated named tag assignments idempotent" do
    add_membership(user: user, workspace: workspace)
    subscriber = workspace.subscribers.create!(email: "tagged@example.test")

    2.times do
      post "/v1/subscribers/#{subscriber.id}/tags", params: { name: "Readers" }, headers: headers, as: :json
      expect(response).to have_http_status(:created)
    end

    expect(workspace.tags.sole).to eq(subscriber.tags.sole)
  end

  context "with committed data shared between requests" do
    self.use_transactional_tests = false

    after do
      workspace.destroy!
      user.destroy!
    end

    it "recovers when create and import simultaneously insert the same workspace email" do
      add_membership(user: user, workspace: workspace)
      request_headers = headers
      arrivals = Queue.new
      release = Queue.new
      sql_barrier = lambda do |_name, _start, _finish, _id, payload|
        next unless Thread.current[:waiting_for_contact_lookup]
        next unless payload[:sql].start_with?('SELECT "subscribers".*') && payload[:sql].include?('"subscribers"."email"')

        Thread.current[:waiting_for_contact_lookup] = false
        arrivals << true
        Timeout.timeout(10) { release.pop }
      end

      outcomes = ActiveSupport::Notifications.subscribed(sql_barrier, "sql.active_record") do
        requests = {
          "/v1/subscribers" => { email: "Same@example.test" },
          "/v1/subscribers/import" => { subscribers: [{ email: "same@example.test" }] }
        }
        workers = requests.map do |path, params|
          Thread.new do
            Thread.current[:waiting_for_contact_lookup] = true
            client = ActionDispatch::Integration::Session.new(Rails.application)
            client.post(path, params: params, headers: request_headers, as: :json)
            [client.response.status, client.response.parsed_body]
          end
        end

        begin
          Timeout.timeout(10) do
            workers.size.times { arrivals.pop }
            workers.size.times { release << true }
            workers.map(&:value)
          end
        ensure
          workers.select(&:alive?).each(&:kill)
          workers.each(&:join)
        end
      end

      (create_status, create_body), (import_status, import_body) = outcomes
      expect(create_status).to be_in([200, 201])
      expect(import_status).to eq(200)
      expect([create_body.dig("meta", "created") ? 1 : 0, import_body.dig("data", "created")]).to contain_exactly(0, 1)
      expect(workspace.subscribers.sole.email).to eq("same@example.test")
    end
  end
end
