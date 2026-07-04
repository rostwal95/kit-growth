# frozen_string_literal: true

require "rails_helper"

RSpec.describe Experiments::Eligibility do
  it "requires a canonical workspace-created event" do
    experiment, = create_experiment
    workspace = Workspace.create!(name: "No eligibility event")

    expect(described_class.call(experiment: experiment, unit_id: workspace.id)).to have_attributes(
      eligible: false,
      reason: "eligibility_event_missing"
    )
  end

  it "excludes internal fixture workspaces" do
    now = Time.current
    experiment, = create_experiment(at: now)
    workspace = Workspace.create!(name: "Internal fixture")
    IngestEventJob.perform_now(
      event_id: SecureRandom.uuid,
      workspace_id: workspace.id,
      event_name: "workspace_created",
      occurred_at: now,
      subject_type: "workspace",
      subject_id: workspace.id,
      properties: { internal_test_workspace: true }
    )

    expect(described_class.call(experiment: experiment, unit_id: workspace.id, at: now)).to have_attributes(
      eligible: false,
      reason: "excluded_internal_workspace"
    )
  end

  it "excludes workspaces that converted before eligibility" do
    now = Time.current
    experiment, = create_experiment(at: now)
    workspace = Workspace.create!(name: "Previously converted")
    IngestEventJob.perform_now(
      event_id: SecureRandom.uuid,
      workspace_id: workspace.id,
      event_name: "capture_published",
      occurred_at: now - 2.minutes,
      subject_type: "workspace",
      subject_id: workspace.id,
      properties: {}
    )
    IngestEventJob.perform_now(
      event_id: SecureRandom.uuid,
      workspace_id: workspace.id,
      event_name: "workspace_created",
      occurred_at: now - 1.minute,
      subject_type: "workspace",
      subject_id: workspace.id,
      properties: {}
    )

    expect(described_class.call(experiment: experiment, unit_id: workspace.id, at: now)).to have_attributes(
      eligible: false,
      reason: "conversion_before_eligibility"
    )
  end
end
