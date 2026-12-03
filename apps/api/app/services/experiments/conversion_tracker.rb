# frozen_string_literal: true

module Experiments
  class ConversionTracker
    def self.capture_published!(workspace:, content_type:, content_id:, at: Time.current)
      return unless EventStore.certified_for_experiments?

      event_id = Measurement::EventId.deterministic("capture_published", workspace.id, content_type, content_id)
      existing = workspace.events.where(
        event_type: "capture_published", content_type: content_type, content_id: content_id, source: "product_action"
      ).order(:occurred_at).first
      return { event_id: existing.id, inserted: false, occurred_at: existing.occurred_at } if existing

      IngestEventJob.perform_now(
        event_id: event_id,
        workspace_id: workspace.id,
        event_name: "capture_published",
        occurred_at: at,
        source: "product_action",
        subject_type: "workspace",
        subject_id: workspace.id,
        content_type: content_type,
        content_id: content_id
      )
    end

    def self.creator_reactivated!(workspace:, at: Time.current)
      track!(workspace: workspace, event_name: "creator_reactivated", at: at)
    end

    def self.track!(workspace:, event_name:, content_type: nil, content_id: nil, at: Time.current)
      assignments = ExperimentAssignment.includes(:experiment).where(
        unit_type: "workspace",
        unit_id: workspace.id
      ).where.not(exposed_at: nil)

      assignments.filter_map do |assignment|
        experiment = assignment.experiment
        next unless experiment.conversion_event_name == event_name
        next if at < assignment.eligible_at
        next if at > assignment.eligible_at + experiment.attribution_window_hours.hours

        event_id = Measurement::EventId.deterministic(
          event_name,
          assignment.experiment_id,
          workspace.id,
          content_type,
          content_id
        )
        existing = Event.find_by(id: event_id)
        next({ event_id: event_id, inserted: false, occurred_at: existing.occurred_at }) if existing

        IngestEventJob.perform_now(
          event_id: event_id,
          workspace_id: workspace.id,
          event_name: event_name,
          occurred_at: at,
          source: "product_action",
          subject_type: "workspace",
          subject_id: workspace.id,
          content_type: content_type,
          content_id: content_id,
          experiment_id: assignment.experiment_id,
          variant_id: assignment.experiment_variant_id,
          properties: { metric_contract_key: experiment.metric_contract_key }
        )
      end
    end
  end
end
