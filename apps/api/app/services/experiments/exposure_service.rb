# frozen_string_literal: true

module Experiments
  class ExposureService
    Result = Data.define(:recorded, :active, :reason, :assignment)

    def self.call(assignment:, at: Time.current)
      new(assignment: assignment, at: at).call
    end

    def initialize(assignment:, at:)
      @assignment = assignment
      @at = at
    end

    def call
      experiment = @assignment.experiment
      return inactive("experiment_not_running") unless experiment.running_at?(@at)

      flag = FeatureFlags::Evaluator.call(key: experiment.feature_flag_key)
      return inactive(flag.reason) unless flag.enabled

      recorded = ExperimentAssignment.where(id: @assignment.id, exposed_at: nil).update_all(exposed_at: @at) == 1
      @assignment.reload
      track_exposure!
      Result.new(recorded: recorded, active: true, reason: nil, assignment: @assignment)
    end

    private

    def inactive(reason)
      Result.new(recorded: false, active: false, reason: reason, assignment: @assignment)
    end

    def track_exposure!
      IngestEventJob.perform_now(
        event_id: Measurement::EventId.deterministic("experiment_exposed", @assignment.id),
        workspace_id: @assignment.unit_id,
        event_name: "experiment_exposed",
        occurred_at: @assignment.exposed_at,
        source: "experiment_exposure",
        subject_type: @assignment.unit_type,
        subject_id: @assignment.unit_id,
        experiment_id: @assignment.experiment_id,
        variant_id: @assignment.experiment_variant_id,
        properties: { allocation_version: @assignment.allocation_version }
      )
    end
  end
end
