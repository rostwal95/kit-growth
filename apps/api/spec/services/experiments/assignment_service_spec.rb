# frozen_string_literal: true

require "rails_helper"

RSpec.describe Experiments::AssignmentService do
  it "allocates deterministically and keeps one immutable assignment" do
    now = Time.current
    experiment, = create_experiment(at: now)
    workspace = create_eligible_workspace(at: now - 5.minutes)

    first = described_class.call(experiment: experiment, unit_id: workspace.id, at: now)
    experiment.update!(allocation_version: 2)
    replay = described_class.call(experiment: experiment, unit_id: workspace.id, at: now + 1.minute)

    expect(replay.assignment.id).to eq(first.assignment.id)
    expect(replay.assignment.experiment_variant_id).to eq(first.assignment.experiment_variant_id)
    expect(replay.assignment.allocation_version).to eq(1)
    expect(ExperimentAssignment.where(experiment: experiment, unit_id: workspace.id).count).to eq(1)
    expect(Event.where(event_type: "experiment_assigned", subject_id: workspace.id).count).to eq(1)
  end

  it "uses the current allocation version only for newly assigned units" do
    now = Time.current
    experiment, = create_experiment(at: now)
    first_workspace = create_eligible_workspace(at: now - 5.minutes)
    second_workspace = create_eligible_workspace(at: now - 4.minutes)

    first = described_class.call(experiment: experiment, unit_id: first_workspace.id, at: now)
    experiment.update!(allocation_version: 2)
    second = described_class.call(experiment: experiment, unit_id: second_workspace.id, at: now)

    expect(first.assignment.allocation_version).to eq(1)
    expect(second.assignment.allocation_version).to eq(2)
  end

  it "fails closed when the feature flag kill switch is active" do
    now = Time.current
    experiment, = create_experiment(at: now)
    workspace = create_eligible_workspace(at: now - 5.minutes)
    FeatureFlag.find_by!(key: experiment.feature_flag_key).update!(kill_switch: true)

    result = described_class.call(experiment: experiment, unit_id: workspace.id, at: now)

    expect(result).to have_attributes(active: false, eligible: false, reason: "kill_switch_active", assignment: nil)
  end

  it "rejects units outside the 24-hour eligibility window" do
    now = Time.current
    experiment, = create_experiment(at: now)
    workspace = create_eligible_workspace(at: now - 25.hours)

    result = described_class.call(experiment: experiment, unit_id: workspace.id, at: now)

    expect(result).to have_attributes(active: false, eligible: false, reason: "eligibility_window_expired")
  end

  it "rejects an invalid allocation total" do
    now = Time.current
    experiment, = create_experiment(at: now)
    workspace = create_eligible_workspace(at: now - 5.minutes)
    experiment.experiment_variants.find_by!(key: "control").update!(allocation_weight: 4_000)

    expect do
      described_class.call(experiment: experiment, unit_id: workspace.id, at: now)
    end.to raise_error(ArgumentError, /must total 10000/)
  end
end
