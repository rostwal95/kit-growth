# frozen_string_literal: true

require "rails_helper"

RSpec.describe "Retention experiment reuse" do
  it "reuses assignment, exposure, conversion, and readout with a 14-day contract" do
    now = Time.current
    experiment, = create_experiment(
      key: "retention-nudge-v1",
      at: now,
      eligibility_event_name: "creator_became_at_risk",
      conversion_event_name: "creator_reactivated",
      attribution_window_hours: 336,
      exclude_prior_conversion: false,
      minimum_sample_size: 2
    )
    workspace = create_eligible_workspace(
      at: now - 1.hour,
      event_name: "creator_became_at_risk"
    )

    assignment = Experiments::AssignmentService.call(
      experiment: experiment,
      unit_id: workspace.id,
      at: now
    ).assignment
    exposure = Experiments::ExposureService.call(assignment: assignment, at: now + 1.minute)
    first = Experiments::ConversionTracker.creator_reactivated!(workspace: workspace, at: now + 2.minutes)
    replay = Experiments::ConversionTracker.creator_reactivated!(workspace: workspace, at: now + 3.minutes)
    readout = Experiments::ReadoutService.generate!(experiment: experiment, at: now + 4.minutes)
    variant = readout.results.fetch("variants").find { |item| item.fetch("id") == assignment.experiment_variant_id }

    expect(exposure.recorded).to be(true)
    expect(first.first).to include(inserted: true)
    expect(replay.first).to include(inserted: false)
    expect(Event.where(event_type: "creator_reactivated", experiment_id: experiment.id).count).to eq(1)
    expect(readout.results.fetch("attribution_window_hours")).to eq(336)
    expect(variant).to include("exposure_count" => 1, "conversion_count" => 1)
  end

  it "allows a new at-risk episode after a previous reactivation" do
    now = Time.current
    experiment, = create_experiment(
      key: "retention-nudge-v1",
      at: now,
      eligibility_event_name: "creator_became_at_risk",
      conversion_event_name: "creator_reactivated",
      attribution_window_hours: 336,
      exclude_prior_conversion: false
    )
    workspace = Workspace.create!(name: "Returning creator")
    %w[creator_reactivated creator_became_at_risk].each_with_index do |event_name, index|
      IngestEventJob.perform_now(
        event_id: SecureRandom.uuid,
        workspace_id: workspace.id,
        event_name: event_name,
        occurred_at: now - (2 - index).hours,
        subject_type: "workspace",
        subject_id: workspace.id,
        properties: {}
      )
    end

    result = Experiments::Eligibility.call(experiment: experiment, unit_id: workspace.id, at: now)

    expect(result).to have_attributes(eligible: true, reason: nil)
  end
end
