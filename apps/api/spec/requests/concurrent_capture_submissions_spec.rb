# frozen_string_literal: true

require "rails_helper"
require "timeout"

RSpec.describe "Concurrent capture submissions", type: :request do
  include ActiveJob::TestHelper

  # The parallel requests must see committed data through separate connections.
  self.use_transactional_tests = false

  let(:workspace) { Workspace.create!(name: "Concurrent opt-in fixture") }
  let(:form) do
    workspace.forms.create!(name: "Dispatch", display_mode: "inline", status: "published",
      document: { type: "doc", content: [] })
  end

  after { workspace.destroy! }

  it "accepts simultaneous first signups without overwriting the winning subscriber or counting the form twice" do
    path = "/v1/forms/#{form.id}/submissions"
    address = "reader-#{SecureRandom.hex(8)}@example.test"
    payloads = [
      { email: " #{address.upcase} ", first_name: "First", utm: { source: "first" } },
      { email: address, first_name: "Second", utm: { source: "second" } }
    ]

    responses = nil
    expect do
      responses = submit_concurrently(path, payloads)
    end.to have_enqueued_mail(CaptureConfirmationMailer, :confirmation).once

    expect(responses).to eq([202, 202])
    subscriber = workspace.subscribers.sole
    submission = form.form_submissions.sole
    expect(subscriber).to be_pending_confirmation
    expect(subscriber).to have_attributes(email: address, signup_source: "form")
    expect(subscriber.confirmation_requested_at).to be_present
    expect(payloads).to include(hash_including(first_name: subscriber.first_name, utm: { source: subscriber.utm.fetch("source") }))
    expect(submission).to have_attributes(subscriber_id: subscriber.id, utm: subscriber.utm)
    expect(workspace.daily_rollups.where(metric: %w[content_subscribers grow_subscribers]).pluck(:value)).to contain_exactly(1, 1)
  end

  def submit_concurrently(path, payloads)
    arrivals = Queue.new
    release = Queue.new
    inserts = Queue.new
    on_query = lambda do |_name, _begin, _end, _id, payload|
      next unless Thread.current[:capture_signup_request]

      sql = payload[:sql]
      if sql.start_with?('INSERT INTO "subscribers"')
        inserts << payload[:exception_object]
      elsif Thread.current[:capture_signup_request] == :before_lookup &&
          sql.start_with?('SELECT "subscribers".*') && sql.include?('"subscribers"."email"')
        Thread.current[:capture_signup_request] = :after_lookup
        arrivals << true
        Timeout.timeout(10) { release.pop }
      end
    end

    ActiveSupport::Notifications.subscribed(on_query, "sql.active_record") do
      workers = payloads.map do |params|
        Thread.new do
          Thread.current[:capture_signup_request] = :before_lookup
          client = ActionDispatch::Integration::Session.new(Rails.application)
          client.post(path, params: params, as: :json)
          client.response.status
        end
      end

      begin
        Timeout.timeout(10) do
          payloads.length.times { arrivals.pop }
          payloads.length.times { release << true }
          responses = workers.map(&:value)
          expect(inserts.size).to eq(payloads.length)
          expect(inserts.size.times.filter_map { inserts.pop }).to contain_exactly(an_instance_of(ActiveRecord::RecordNotUnique))
          responses
        end
      ensure
        workers.each { |worker| worker.kill if worker.alive? }
        workers.each(&:join)
      end
    end
  end
end
