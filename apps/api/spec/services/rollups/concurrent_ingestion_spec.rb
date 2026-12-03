# frozen_string_literal: true

require "rails_helper"
require "timeout"

RSpec.describe "Concurrent rollup ingestion" do
  self.use_transactional_tests = false

  let(:workspace) { Workspace.create!(name: "Concurrent rollup fixture") }
  let(:subscriber) { workspace.subscribers.create!(email: "reader@example.test") }
  let(:content_id) { SecureRandom.uuid }
  let(:occurred_at) { Time.utc(2026, 7, 3, 12, 0, 0) }

  before { subscriber }

  after do
    workspace.events.delete_all
    workspace.destroy!
  end

  it "lets both ingestions acquire shared workspace locks and preserves the newest engagement" do
    arrivals = Queue.new
    release = Queue.new
    workers = []
    pause_workspace_lock("FOR SHARE", arrivals, release) do
      workers = [occurred_at, occurred_at + 1.minute].map do |at|
        background do
          Thread.current[:rollup_lock_probe] = true
          ingest(at)
        end
      end

      Timeout.timeout(10) do
        workers.length.times { arrivals.pop }
        workers.length.times { release << true }
        workers.each(&:value)
      end
    end

    expect(workspace.events.count).to eq(2)
    expect(rollup.value).to eq(2)
    expect(subscriber.reload.last_opened_at).to eq(occurred_at + 1.minute)
  ensure
    stop_workers(workers)
  end

  it "blocks ingestion behind the rebuilder until the raw-event snapshot and rollups agree" do
    ingest(occurred_at)
    rollup.update!(value: 99)
    arrivals = Queue.new
    release = Queue.new
    writer_backend = Queue.new
    workers = []

    pause_workspace_lock("FOR NO KEY UPDATE", arrivals, release) do
      rebuilding = background do
        Thread.current[:rollup_lock_probe] = true
        Rollups::Rebuilder.call(workspace_id: workspace.id)
      end
      workers << rebuilding
      Timeout.timeout(10) { arrivals.pop }

      writer = background do |connection|
        writer_backend << connection.select_value("SELECT pg_backend_pid()")
        ingest(occurred_at + 1.minute)
      end
      workers << writer
      wait_for_database_blocker(Timeout.timeout(10) { writer_backend.pop })
      release << true
      expect(Timeout.timeout(10) { rebuilding.value }).to include(consistent: true)
      Timeout.timeout(10) { writer.value }
    end

    expect(workspace.events.count).to eq(2)
    expect(rollup.value).to eq(2)
  ensure
    stop_workers(workers)
  end

  it "serializes differently timed queued opens for the same recipient without a recipient row lock" do
    broadcast = workspace.broadcasts.create!(name: "Issue", subject: "Issue", document: { type: "doc", content: [] })
    batch = broadcast.broadcast_send_batches.create!(
      workspace: workspace, audience: { type: "all_active" }, status: "sent", total_recipients: 1
    )
    recipient = batch.broadcast_recipients.create!(subscriber: subscriber, email: subscriber.email, status: "sent")
    arrivals = Queue.new
    release = Queue.new
    duplicate_backend = Queue.new
    workers = []

    pause_workspace_lock("FOR SHARE", arrivals, release) do
      workers << background do
        Thread.current[:rollup_lock_probe] = true
        RecordBroadcastOpenJob.perform_now(recipient_id: recipient.id, occurred_at: occurred_at)
      end
      Timeout.timeout(10) { arrivals.pop }
      BroadcastRecipient.transaction do
        expect(BroadcastRecipient.lock("FOR UPDATE NOWAIT").find(recipient.id)).to eq(recipient)
      end
      workers << background do |connection|
        duplicate_backend << connection.select_value("SELECT pg_backend_pid()")
        RecordBroadcastOpenJob.perform_now(recipient_id: recipient.id, occurred_at: occurred_at + 2.minutes)
      end
      wait_for_database_blocker(Timeout.timeout(10) { duplicate_backend.pop })
      release << true
      Timeout.timeout(10) { workers.each(&:value) }
    end

    expect(workspace.events.sole.occurred_at).to eq(occurred_at)
    expect(rollup.value).to eq(1)
    expect(subscriber.reload.last_opened_at).to eq(occurred_at)
  ensure
    stop_workers(workers)
  end

  def ingest(at)
    IngestEventJob.perform_now(event_id: SecureRandom.uuid, event_name: "email_open", workspace_id: workspace.id,
      subscriber_id: subscriber.id, occurred_at: at, source: "spec", content_type: "broadcast", content_id: content_id)
  end

  def rollup
    workspace.daily_rollups.find_by!(metric: "broadcast_opens")
  end

  def background(&work)
    Thread.new do
      Rails.application.executor.wrap do
        ActiveRecord::Base.connection_pool.with_connection(&work)
      end
    end
  end

  def pause_workspace_lock(mode, arrivals, release)
    wait_at_lock = lambda do |_name, _begin, _end, _id, payload|
      next unless Thread.current[:rollup_lock_probe] && payload[:sql].start_with?('SELECT "workspaces".*')
      next unless payload[:sql].include?(mode)

      arrivals << true
      Timeout.timeout(10) { release.pop }
    end
    ActiveSupport::Notifications.subscribed(wait_at_lock, "sql.active_record") { yield }
  end

  def wait_for_database_blocker(pid)
    Timeout.timeout(10) do
      ActiveRecord::Base.connection_pool.with_connection do |connection|
        sleep(0.01) until connection.select_value("SELECT cardinality(pg_blocking_pids(#{Integer(pid)}))").positive?
      end
    end
  end

  def stop_workers(workers)
    workers.each { |worker| worker.kill if worker.alive? }
    workers.each(&:join)
  end
end
