# frozen_string_literal: true

require "rails_helper"

RSpec.describe Experiments::ReadoutService do
  it "reports insufficient evidence and the registered metric window" do
    now = Time.current
    experiment, = create_experiment(at: now, minimum_sample_size: 2)
    workspace = create_eligible_workspace(at: now - 5.minutes)
    assignment = Experiments::AssignmentService.call(
      experiment: experiment,
      unit_id: workspace.id,
      at: now
    ).assignment
    Experiments::ExposureService.call(assignment: assignment, at: now + 1.minute)

    readout = described_class.generate!(experiment: experiment, at: now + 2.minutes)

    expect(readout.status).to eq("insufficient_evidence")
    expect(readout.results).to include("attribution_window_hours" => 24)
    expect(readout.limitations).to include(/Minimum exposure threshold/)
  end

  it "counts only exposed conversions inside the eligibility window" do
    now = Time.current
    experiment, = create_experiment(at: now, minimum_sample_size: 1)
    workspace = create_eligible_workspace(at: now - 5.minutes)
    assignment = Experiments::AssignmentService.call(
      experiment: experiment,
      unit_id: workspace.id,
      at: now
    ).assignment
    Experiments::ExposureService.call(assignment: assignment, at: now + 1.minute)
    Experiments::ConversionTracker.capture_published!(
      workspace: workspace,
      content_type: "form",
      content_id: SecureRandom.uuid,
      at: now + 2.minutes
    )

    pending = described_class.generate!(experiment: experiment, at: now + 23.hours + 50.minutes)
    expect(pending.results.fetch("variants")).to include(
      include("id" => assignment.experiment_variant_id, "pending_exposure_count" => 1, "conversion_count" => 0)
    )

    readout = described_class.generate!(experiment: experiment, at: now + 24.hours)
    variant = readout.results.fetch("variants").find { |item| item.fetch("id") == assignment.experiment_variant_id }

    expect(variant).to include("mature_exposure_count" => 1, "pending_exposure_count" => 0,
      "conversion_count" => 1, "conversion_rate" => 1.0)
  end

  it "does not attribute conversions after 24 hours" do
    now = Time.current
    experiment, = create_experiment(at: now, minimum_sample_size: 1)
    workspace = create_eligible_workspace(at: now - 23.hours)
    assignment = Experiments::AssignmentService.call(
      experiment: experiment,
      unit_id: workspace.id,
      at: now
    ).assignment
    Experiments::ExposureService.call(assignment: assignment, at: now + 1.minute)

    tracked = Experiments::ConversionTracker.capture_published!(
      workspace: workspace,
      content_type: "form",
      content_id: SecureRandom.uuid,
      at: now + 2.hours
    )

    expect(tracked).to include(inserted: true)
    expect(Event.where(event_type: "capture_published", experiment_id: experiment.id)).to be_empty
    result = described_class.generate!(experiment: experiment, at: now + 3.hours)
    expect(result.results.fetch("variants").sum { |item| item.fetch("conversion_count") }).to eq(0)
  end

  it "moves to a directional readout only after every variant meets the sample floor" do
    now = Time.current
    experiment, control, treatment = create_experiment(at: now, minimum_sample_size: 1)
    [control, treatment].each do |variant|
      workspace = create_eligible_workspace_for_variant(
        experiment: experiment,
        variant: variant,
        at: now - 5.minutes
      )
      assignment = Experiments::AssignmentService.call(
        experiment: experiment,
        unit_id: workspace.id,
        at: now
      ).assignment
      Experiments::ExposureService.call(assignment: assignment, at: now + 1.minute)
    end

    readout = described_class.generate!(experiment: experiment, at: now + 24.hours)

    expect(readout.status).to eq("directional")
    expect(readout.results.fetch("variants").map { |variant| variant.fetch("exposure_count") }).to eq([1, 1])
  end

  it "includes eligible conversions that arrive after recruitment closes" do
    now = Time.current
    experiment, control, treatment = create_experiment(at: now, minimum_sample_size: 1)
    workspaces = [control, treatment].map do |variant|
      workspace = create_eligible_workspace_for_variant(experiment: experiment, variant: variant, at: now - 5.minutes)
      assignment = Experiments::AssignmentService.call(experiment: experiment, unit_id: workspace.id, at: now).assignment
      Experiments::ExposureService.call(assignment: assignment, at: now + 1.minute)
      workspace
    end
    experiment.update!(status: "completed", ends_at: now + 2.minutes)
    Experiments::ConversionTracker.capture_published!(
      workspace: workspaces.first, content_type: "form", content_id: SecureRandom.uuid, at: now + 10.minutes
    )

    pending = described_class.generate!(experiment: experiment, at: now + 20.minutes)
    readout = described_class.generate!(experiment: experiment, at: now + 24.hours)

    expect(pending.status).to eq("insufficient_evidence")
    expect(readout.status).to eq("decision_ready")
    expect(readout.results.fetch("variants")).to include(
      include("id" => control.id, "mature_exposure_count" => 1, "conversion_count" => 1)
    )
  end
end
