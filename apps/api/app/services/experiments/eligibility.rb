# frozen_string_literal: true

module Experiments
  class Eligibility
    Result = Data.define(:eligible, :reason, :eligible_at)

    def self.call(experiment:, unit_id:, at: Time.current)
      return Result.new(eligible: false, reason: "unsupported_unit_type", eligible_at: nil) unless experiment.unit_type == "workspace"

      workspace = Workspace.find_by(id: unit_id)
      return Result.new(eligible: false, reason: "workspace_not_found", eligible_at: nil) unless workspace

      event_scope = Event.where(workspace_id: unit_id, event_type: experiment.eligibility_event_name)
      created_event = if experiment.eligibility_event_name == "workspace_created"
        event_scope.order(:occurred_at).first
      else
        event_scope.order(occurred_at: :desc).first
      end
      return Result.new(eligible: false, reason: "eligibility_event_missing", eligible_at: nil) unless created_event
      if created_event.properties.fetch("internal_test_workspace", false)
        return Result.new(eligible: false, reason: "excluded_internal_workspace", eligible_at: created_event.occurred_at)
      end
      if experiment.exclude_prior_conversion? && Event.where(
        workspace_id: unit_id,
        event_type: experiment.conversion_event_name,
        occurred_at: ...created_event.occurred_at
      ).exists?
        return Result.new(eligible: false, reason: "conversion_before_eligibility", eligible_at: created_event.occurred_at)
      end
      if at > created_event.occurred_at + experiment.attribution_window_hours.hours
        return Result.new(eligible: false, reason: "eligibility_window_expired", eligible_at: created_event.occurred_at)
      end

      quality = Metrics::Repository.new(workspace: workspace).data_quality_status
      unless quality.fetch(:ready_for_experiments)
        return Result.new(eligible: false, reason: "measurement_not_ready", eligible_at: created_event.occurred_at)
      end

      Result.new(eligible: true, reason: nil, eligible_at: created_event.occurred_at)
    end
  end
end
