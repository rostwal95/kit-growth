# frozen_string_literal: true

require "rails_helper"
require "timeout"

RSpec.describe "Registration concurrency", type: :request do
  self.use_transactional_tests = false

  let(:run_id) { SecureRandom.hex(8) }
  let(:emails) { %w[first second].map { |label| "register-#{label}-#{run_id}@example.test" } }
  let(:name) { "Concurrent Creator #{run_id}" }

  after do
    User.where(email: emails).each do |user|
      user.workspaces.destroy_all
      user.destroy!
    end
  end

  it "returns a validation response for simultaneous registrations of the same email" do
    responses = register_concurrently([emails.first, " #{emails.first.upcase} "], /SELECT 1 AS one FROM "users".*"email"/)

    expect(responses.map(&:status)).to contain_exactly(201, 422)
    expect(responses.find { |response| response.status == 422 }.parsed_body.dig("errors", "email")).not_to be_empty
    expect(User.where(email: emails.first).sole.workspaces.count).to eq(1)
  end

  it "provisions different workspaces for two new users with the same creator name" do
    responses = register_concurrently(emails, /SELECT 1 AS one FROM "workspaces".*"handle"/)

    expect(responses.map(&:status)).to eq([201, 201])
    workspaces = User.where(email: emails).map { |user| user.workspaces.sole }
    expect(workspaces.map(&:handle).uniq.length).to eq(2)
    expect(workspaces.map { |workspace| workspace.events.where(event_type: "workspace_created").count }).to eq([1, 1])
  end

  def register_concurrently(addresses, query)
    waiting = Queue.new
    release = Queue.new
    on_query = lambda do |_name, _start, _finish, _id, payload|
      next unless Thread.current[:registration_waiting] && query.match?(payload[:sql])

      Thread.current[:registration_waiting] = false
      waiting << true
      Timeout.timeout(10) { release.pop }
    end
    creator_name = name
    ActiveSupport::Notifications.subscribed(on_query, "sql.active_record") do
      workers = addresses.map do |email|
        Thread.new do
          Thread.current[:registration_waiting] = true
          client = ActionDispatch::Integration::Session.new(Rails.application)
          client.post("/v1/users", params: { email: email, name: creator_name, password: "local-test-password" }, as: :json)
          client.response
        end
      end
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
end
