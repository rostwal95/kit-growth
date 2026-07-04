# frozen_string_literal: true

module Experiments
  class AssignmentService
    Result = Data.define(:assignment, :eligible, :active, :reason)

    def self.call(experiment:, unit_id:, at: Time.current)
      new(experiment: experiment, unit_id: unit_id, at: at).call
    end

    def initialize(experiment:, unit_id:, at:)
      @experiment = experiment
      @unit_id = unit_id
      @at = at
    end

    def call
      existing = find_assignment
      gate = assignment_gate
      return result_for_existing(existing, gate) if existing
      return Result.new(assignment: nil, eligible: false, active: false, reason: gate[:reason]) unless gate[:active]

      eligibility = Eligibility.call(experiment: @experiment, unit_id: @unit_id, at: @at)
      unless eligibility.eligible
        return Result.new(assignment: nil, eligible: false, active: false, reason: eligibility.reason)
      end

      assignment = create_assignment!(eligible_at: eligibility.eligible_at)
      track_assignment!(assignment)
      Result.new(assignment: assignment, eligible: true, active: true, reason: nil)
    end

    private

    def assignment_gate
      return { active: false, reason: "experiment_not_running" } unless @experiment.running_at?(@at)

      flag_result = FeatureFlags::Evaluator.call(key: @experiment.feature_flag_key)
      { active: flag_result.enabled, reason: flag_result.reason }
    end

    def result_for_existing(assignment, gate)
      track_assignment!(assignment)
      Result.new(assignment: assignment, eligible: true, active: gate[:active], reason: gate[:reason])
    end

    def find_assignment
      ExperimentAssignment.find_by(
        experiment: @experiment,
        unit_type: @experiment.unit_type,
        unit_id: @unit_id
      )
    end

    def create_assignment!(eligible_at:)
      attributes = {
        experiment: @experiment,
        experiment_variant: Allocator.call(experiment: @experiment, unit_id: @unit_id),
        unit_type: @experiment.unit_type,
        unit_id: @unit_id,
        allocation_version: @experiment.allocation_version,
        eligible_at: eligible_at,
        assigned_at: @at
      }

      ExperimentAssignment.transaction(requires_new: true) do
        ExperimentAssignment.create!(attributes)
      end
    rescue ActiveRecord::RecordNotUnique
      find_assignment || raise
    end

    def track_assignment!(assignment)
      IngestEventJob.perform_now(
        event_id: Measurement::EventId.deterministic("experiment_assigned", assignment.id),
        workspace_id: assignment.unit_id,
        event_name: "experiment_assigned",
        occurred_at: assignment.assigned_at,
        source: "experiment_assignment",
        subject_type: assignment.unit_type,
        subject_id: assignment.unit_id,
        experiment_id: assignment.experiment_id,
        variant_id: assignment.experiment_variant_id,
        properties: { allocation_version: assignment.allocation_version }
      )
    end
  end
end
