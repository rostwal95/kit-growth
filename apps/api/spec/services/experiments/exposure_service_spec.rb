# frozen_string_literal: true

require "rails_helper"

RSpec.describe Experiments::ExposureService do
  it "keeps assignment and exposure separate and records one exposure" do
    now = Time.current
    experiment, = create_experiment(at: now)
    workspace = create_eligible_workspace(at: now - 5.minutes)
    assignment = Experiments::AssignmentService.call(
      experiment: experiment,
      unit_id: workspace.id,
      at: now
    ).assignment

    expect(Event.where(event_type: "experiment_exposed", subject_id: workspace.id)).to be_empty
    first = described_class.call(assignment: assignment, at: now + 1.minute)
    replay = described_class.call(assignment: assignment, at: now + 2.minutes)

    expect(first.recorded).to be(true)
    expect(replay.recorded).to be(false)
    expect(replay.assignment.exposed_at).to be_within(0.000001).of(now + 1.minute)
    expect(Event.where(event_type: "experiment_exposed", subject_id: workspace.id).count).to eq(1)
  end

  it "does not expose an assignment after the kill switch activates" do
    now = Time.current
    experiment, = create_experiment(at: now)
    workspace = create_eligible_workspace(at: now - 5.minutes)
    assignment = Experiments::AssignmentService.call(
      experiment: experiment,
      unit_id: workspace.id,
      at: now
    ).assignment
    FeatureFlag.find_by!(key: experiment.feature_flag_key).update!(kill_switch: true)

    result = described_class.call(assignment: assignment, at: now + 1.minute)

    expect(result).to have_attributes(active: false, recorded: false, reason: "kill_switch_active")
    expect(assignment.reload.exposed_at).to be_nil
  end
end
