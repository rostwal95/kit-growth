# frozen_string_literal: true

require "timeout"

abort "Run this fixture benchmark against the isolated development stack" unless Rails.env.development?

def wait_for_deliveries(scope)
  # The Rails runner keeps one executor active while a separate Sidekiq process updates these rows.
  WelcomeSequenceDelivery.uncached do
    Timeout.timeout(30) { sleep(0.05) while scope.where(status: "queued").exists? }
  end
end

def percentile(values, fraction)
  return if values.empty?

  values.sort.fetch((values.length * fraction).ceil - 1)
end

size = Integer(ENV.fetch("WELCOME_SEQUENCE_BURST_SIZE", "24"))
abort "WELCOME_SEQUENCE_BURST_SIZE must be between 1 and 100" unless size.between?(1, 100)

workspace = Workspace.create!(name: "Welcome delivery verification #{SecureRandom.hex(4)}")
begin
  monitor = WelcomeSequenceMonitor.create!(workspace: workspace, connection_id: SecureRandom.uuid,
    status: "connected", form_id: "101", sequence_id: "201", simulation_approved: true)
  connection = WelcomeSequenceHealth::Connection.new(workspace: workspace)
  size.times do
    connection.command!(command: "sample_signup", request_id: SecureRandom.uuid,
      connection_id: monitor.connection_id, form_id: monitor.form_id, sequence_id: monitor.sequence_id)
  end

  scope = monitor.active_deliveries
  wait_for_deliveries(scope)
  succeeded, failed = scope.partition { |delivery| delivery.status == "processed" }
  queue_ages = succeeded.map(&:queue_age_ms)
  processing_times = succeeded.map(&:processing_ms)
  events = workspace.events.where(source: WelcomeSequenceHealth::Manifest::SOURCE)
  original_event_count = events.count

  replay = succeeded.first
  if replay
    connection.command!(command: "replay", receipt_id: replay.id, request_id: SecureRandom.uuid)
    wait_for_deliveries(scope.where(id: replay.id))
    replay.reload
  end

  report = Metrics::WelcomeSequenceHealthReport.new(monitor).call
  result = {
    enqueued: size,
    processed: succeeded.length,
    failed: failed.length,
    failure_rate: failed.length.fdiv(size),
    error_codes: failed.map(&:error_code).tally,
    queue_age_p50_ms: percentile(queue_ages, 0.50),
    queue_age_p95_ms: percentile(queue_ages, 0.95),
    processing_p50_ms: percentile(processing_times, 0.50),
    processing_p95_ms: percentile(processing_times, 0.95),
    events_before_replay: original_event_count,
    events_after_replay: Event.uncached { events.count },
    replay_duplicates: replay&.duplicate_count,
    observed_enrollments: report.fetch(:enrolled_count)
  }
  puts JSON.generate(result)

  success = failed.empty? && original_event_count == size * 2 && result.fetch(:events_after_replay) == original_event_count &&
    replay.status == "processed" && replay.duplicate_count == 2 && report.fetch(:enrolled_count) == size
  abort "Unexpected fixture delivery outcome" unless success
ensure
  workspace.destroy!
end
