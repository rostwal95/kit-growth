# frozen_string_literal: true

require "rails_helper"
require "timeout"

RSpec.describe "Magic link concurrency", type: :request do
  self.use_transactional_tests = false

  let(:email) { "magic-link-#{SecureRandom.hex(8)}@example.test" }
  let(:issue_path) { "/v1/auth/magic_link" }

  after do
    if (user = User.find_by(email: email))
      user.workspaces.destroy_all
      MagicLinkToken.where(user: user).delete_all
      user.destroy!
    end
  end

  it "issues separate links for one user when two inserts collide" do
    requests = concurrent_requests(issue_path, { email: email }, /SELECT 1 AS one FROM "users".*"email"/)

    expect(requests.map(&:status)).to eq([202, 202])
    user = User.find_by!(email: email)
    expect(requests.map { |response| response.parsed_body.fetch("debug_user_id") }).to eq([user.id, user.id])
    expect(MagicLinkToken.where(user: user).count).to eq(2)
  end

  it "recovers when the uniqueness validation sees the winning insert after the first lookup" do
    waiting = Queue.new
    release = Queue.new
    on_query = sql_barrier(/SELECT "users"\.\* FROM "users".*"email"/, waiting, release)

    ActiveSupport::Notifications.subscribed(on_query, "sql.active_record") do
      worker = Thread.new { request_from_worker(issue_path, { email: email }) }
      begin
        Timeout.timeout(10) do
          waiting.pop
          post issue_path, params: { email: email }, as: :json
          expect(response).to have_http_status(:accepted)
          winner = response.parsed_body.fetch("debug_user_id")
          release << true
          expect(worker.value.status).to eq(202)
          expect(worker.value.parsed_body.fetch("debug_user_id")).to eq(winner)
        end
      ensure
        worker.kill if worker.alive?
        worker.join
      end
    end
  end

  it "consumes one link at most once even when both requests read it unused" do
    user = User.create!(email: email, password: "test-password")
    token = MagicLinkToken.issue_for(user)
    requests = concurrent_requests("#{issue_path}/verify", { token: token }, /SELECT "magic_link_tokens"\.\*.*"used_at"/)

    expect(requests.map(&:status)).to contain_exactly(200, 401)
    expect(user.api_access_tokens.count).to eq(1)
  end

  def concurrent_requests(path, params, query)
    waiting = Queue.new
    release = Queue.new
    ActiveSupport::Notifications.subscribed(sql_barrier(query, waiting, release), "sql.active_record") do
      workers = Array.new(2) { Thread.new { request_from_worker(path, params) } }
      begin
        Timeout.timeout(10) do
          workers.size.times { waiting.pop }
          workers.size.times { release << true }
          workers.map(&:value)
        end
      ensure
        workers.select(&:alive?).each(&:kill)
        workers.each(&:join)
      end
    end
  end

  def sql_barrier(query, waiting, release)
    lambda do |_name, _start, _finish, _id, payload|
      next unless Thread.current[:magic_link_waiting] && query.match?(payload[:sql])

      Thread.current[:magic_link_waiting] = false
      waiting << true
      Timeout.timeout(10) { release.pop }
    end
  end

  def request_from_worker(path, params)
    Thread.current[:magic_link_waiting] = true
    client = ActionDispatch::Integration::Session.new(Rails.application)
    client.post(path, params: params, as: :json)
    client.response
  end
end
