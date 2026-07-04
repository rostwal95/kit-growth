# frozen_string_literal: true

module ExperimentHelpers
  def create_experiment(
    key: "activation-checklist-v1",
    at: Time.current,
    minimum_sample_size: 20,
    flag_enabled: true,
    eligibility_event_name: "workspace_created",
    conversion_event_name: "capture_published",
    attribution_window_hours: 24,
    exclude_prior_conversion: true
  )
    feature_flag_key = "#{key}-enabled"
    feature_flag = FeatureFlag.find_or_initialize_by(key: feature_flag_key)
    feature_flag.assign_attributes(
      enabled: flag_enabled,
      kill_switch: false,
      rules: {}
    )
    feature_flag.save!

    experiment = Experiment.find_or_initialize_by(key: key)
    if experiment.persisted?
      experiment.experiment_assignments.delete_all
      experiment.growth_readouts.delete_all
      experiment.experiment_variants.delete_all
    end
    experiment.assign_attributes(
      key: key,
      name: "Activation checklist",
      hypothesis: "A guided checklist increases first capture publication within 24 hours.",
      status: "running",
      unit_type: "workspace",
      feature_flag_key: feature_flag_key,
      metric_contract_key: "activation.capture_published_24h",
      allocation_version: 1,
      minimum_sample_size: minimum_sample_size,
      eligibility_event_name: eligibility_event_name,
      conversion_event_name: conversion_event_name,
      attribution_window_hours: attribution_window_hours,
      exclude_prior_conversion: exclude_prior_conversion,
      starts_at: at - 1.hour,
      ends_at: nil
    )
    experiment.save!
    control = experiment.experiment_variants.create!(
      key: "control",
      name: "Current dashboard",
      allocation_weight: 5_000,
      control: true
    )
    treatment = experiment.experiment_variants.create!(
      key: "treatment",
      name: "Guided activation checklist",
      allocation_weight: 5_000,
      configuration: { "component" => "activation_checklist" }
    )
    [experiment, control, treatment]
  end

  def create_eligible_workspace(name: nil, at: Time.current, event_name: "workspace_created", properties: {})
    workspace = Workspace.create!(name: name || "Eligible #{SecureRandom.hex(4)}")
    IngestEventJob.perform_now(
      event_id: SecureRandom.uuid,
      workspace_id: workspace.id,
      event_name: event_name,
      occurred_at: at,
      source: "request_spec",
      subject_type: "workspace",
      subject_id: workspace.id,
      properties: properties
    )
    workspace
  end

  def create_eligible_workspace_for_variant(experiment:, variant:, at: Time.current)
    workspace_id = loop do
      candidate = SecureRandom.uuid
      selected = Experiments::Allocator.call(experiment: experiment, unit_id: candidate)
      break candidate if selected.id == variant.id
    end

    workspace = Workspace.create!(id: workspace_id, name: "#{variant.name} Workspace")
    IngestEventJob.perform_now(
      event_id: SecureRandom.uuid,
      workspace_id: workspace.id,
      event_name: experiment.eligibility_event_name,
      occurred_at: at,
      source: "request_spec",
      subject_type: "workspace",
      subject_id: workspace.id,
      properties: {}
    )
    workspace
  end
end
