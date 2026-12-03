# frozen_string_literal: true

module Metrics
  class Repository
    CERTIFICATIONS = {
      event_envelope: true,
      postgres_event_idempotency: true,
      atomic_rebuildable_rollups: true,
      metric_contract_registry: true,
      workspace_authorization: true,
      broadcast_idempotency: true,
      cassandra_event_parity: true
    }.freeze

    def initialize(workspace:)
      @workspace = workspace
    end

    def data_quality_status
      event_scope = @workspace.events
      event_count = event_scope.count
      unknown_event_count = event_scope.where.not(event_type: Measurement::EventRegistry.names).count
      invalid_schema_count = event_scope.where.not(schema_version: Measurement::EventRegistry::CURRENT_SCHEMA_VERSION).count
      reconciliation = Rollups::Reconciler.call(workspace_id: @workspace.id)
      pending_certifications = CERTIFICATIONS.filter_map { |name, complete| name.to_s unless complete }
      reasons = quality_reasons(
        event_count: event_count,
        unknown_event_count: unknown_event_count,
        invalid_schema_count: invalid_schema_count,
        reconciliation: reconciliation,
        pending_certifications: pending_certifications
      )
      data_reliable = reasons.none? { |reason| reason != "certifications_pending" }

      {
        status: reasons.empty? ? "ready" : "not_ready",
        ready_for_experiments: reasons.empty?,
        data_reliable: data_reliable,
        reasons: reasons,
        certifications: CERTIFICATIONS,
        pending_certifications: pending_certifications,
        checked_at: Time.current.utc.iso8601,
        event_store: EventStore.adapter.name,
        event_count: event_count,
        last_event_at: event_scope.maximum(:occurred_at)&.utc&.iso8601,
        registered_event_count: Measurement::EventRegistry.names.length,
        metric_contract_count: ContractRegistry.all.length,
        unknown_event_count: unknown_event_count,
        invalid_schema_count: invalid_schema_count,
        rollups: {
          consistent: reconciliation.fetch(:consistent),
          difference_count: reconciliation.fetch(:differences).length,
          differences: reconciliation.fetch(:differences).first(25)
        }
      }
    end

    def activation_milestones
      captures = [@workspace.forms, @workspace.landing_pages]
      live_capture = captures.any? { |scope| scope.where(status: "published").exists? }
      events = @workspace.events
      published_event = events.where(event_type: "capture_published").exists?
      {
        capture_created: captures.any?(&:exists?) || published_event,
        capture_published: live_capture || published_event,
        history_available: EventStore.certified_for_experiments? &&
          events.where(event_type: "workspace_created").exists? && (!live_capture || published_event)
      }
    end

    private

    def quality_reasons(event_count:, unknown_event_count:, invalid_schema_count:, reconciliation:, pending_certifications:)
      [].tap do |reasons|
        reasons << "event_store_adapter_not_certified" unless EventStore.certified_for_experiments?
        reasons << "no_events_observed" if event_count.zero?
        reasons << "unknown_events_present" if unknown_event_count.positive?
        reasons << "invalid_schema_versions_present" if invalid_schema_count.positive?
        reasons << "rollup_drift_detected" unless reconciliation.fetch(:consistent)
        reasons << "certifications_pending" if pending_certifications.any?
      end
    end
  end
end
