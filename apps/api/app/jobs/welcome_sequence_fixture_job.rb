# frozen_string_literal: true

class WelcomeSequenceFixtureJob < ApplicationJob
  queue_as :default

  def perform(attempt_id)
    attempt = find_attempt(attempt_id)
    return unless attempt

    receipt = attempt.welcome_sequence_delivery
    monitor = receipt.welcome_sequence_monitor
    monitor.with_lock do
      attempt.reload
      next unless attempt.status == "queued"

      if attempt.expired?
        attempt.finish!(status: "failed", error_code: "delivery_timed_out")
      elsif monitor.status != "connected" || monitor.connection_id != receipt.connection_id
        attempt.finish!(status: "failed", error_code: "connection_inactive")
      else
        process(attempt, receipt, monitor)
      end
    end
  rescue WelcomeSequenceHealth::Error => error
    record_failure(attempt, error.code)
  rescue EventStore::IdempotencyConflict
    record_failure(attempt, "event_id_conflict")
  rescue StandardError
    record_failure(attempt, "processing_failed")
    raise
  end

  private

  def find_attempt(id)
    WelcomeSequenceDeliveryAttempt.find_by(id: id) ||
      WelcomeSequenceDelivery.find_by(id: id)&.attempts&.pending&.find_by(operation: "delivery")
  end

  def process(attempt, receipt, monitor)
    unless EventStore.certified_for_experiments?
      raise WelcomeSequenceHealth::Error.new("event_store_unavailable", "Welcome monitoring requires PostgreSQL")
    end

    bodies = receipt.fixture_bodies
    digest = WelcomeSequenceHealth::FixtureDelivery.digest(receipt.fixture_version, bodies, receipt.fixture_plan)
    unless ActiveSupport::SecurityUtils.secure_compare(digest, receipt.fixture_sha256)
      raise WelcomeSequenceHealth::Error.new("fixture_integrity_mismatch", "The saved fixture did not match its digest")
    end

    start = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    now = Time.current
    capture_outcome = receipt.kind == "repair" && receipt.repair_outcome.nil?
    before = enrollment_totals(receipt, monitor, now) if capture_outcome
    workflow = monitor.workflow
    bodies = resolve_bodies(receipt, bodies, workflow)
    results = ingest_bodies(bodies, receipt, monitor.workspace_id, workflow)
    if capture_outcome
      receipt.update!(repair_outcome: { before: before, after: enrollment_totals(receipt, monitor, now) })
    end
    attempt.finish!(status: "processed",
      event_count: results.sum { |result| result.fetch(:event_count) },
      duplicate_count: results.sum { |result| result.fetch(:duplicate_count) },
      queue_age_ms: [((now - attempt.queued_at) * 1000).round, 0].max,
      processing_ms: ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - start) * 1000).round)
  end

  def resolve_bodies(receipt, source_bodies, workflow)
    return source_bodies unless receipt.fixture_version == workflow.repair_version
    return receipt.resolved_fixture_bodies if receipt.lookup_trace

    bodies, trace = WelcomeSequenceHealth::FixtureDelivery.new(receipt, workflow: workflow).resolve_repair
    receipt.update!(resolved_fixture_bodies: bodies, lookup_trace: trace)
    bodies
  end

  def ingest_bodies(bodies, receipt, workspace_id, workflow)
    ingest = WelcomeSequenceHealth::DeliveryIngest.new(
      workspace_id: workspace_id, connection_id: receipt.connection_id, form_id: receipt.form_id,
      sequence_id: receipt.sequence_id, workflow: workflow
    )
    bodies.map do |body|
      signature = WelcomeSequenceHealth::Signature.sign(body, connection_id: receipt.connection_id)
      ingest.call(body, signature)
    end
  end

  def enrollment_totals(receipt, monitor, at)
    Metrics::WelcomeSequenceHealthReport.new(monitor, as_of: at, form_id: receipt.form_id, sequence_id: receipt.sequence_id)
      .call.slice(:eligible_count, :enrolled_count)
  end

  def record_failure(attempt, code)
    return unless attempt

    attempt.welcome_sequence_delivery.welcome_sequence_monitor.with_lock do
      attempt.reload
      attempt.finish!(status: "failed", error_code: code) if attempt.status == "queued"
    end
  end
end
