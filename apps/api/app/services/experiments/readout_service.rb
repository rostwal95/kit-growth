# frozen_string_literal: true

module Experiments
  class ReadoutService
    FRESHNESS_WINDOW = 15.minutes

    def self.generate!(experiment:, at: Time.current)
      new(experiment: experiment, at: at).generate!
    end

    def initialize(experiment:, at:)
      @experiment = experiment
      @at = at
    end

    def generate!
      cached = fresh_cached_readout
      return cached if cached

      assignments = @experiment.experiment_assignments.includes(:experiment_variant).to_a
      window_start = @experiment.starts_at || assignments.map(&:eligible_at).compact.min || @experiment.created_at
      window_end = [@experiment.ends_at, @at].compact.min
      variants = variant_results(assignments, window_start: window_start, window_end: window_end)
      minimum_met = variants.all? { |variant| variant.fetch(:exposure_count) >= @experiment.minimum_sample_size }
      status = if !minimum_met
        "insufficient_evidence"
      elsif @experiment.status == "completed"
        "decision_ready"
      else
        "directional"
      end

      GrowthReadout.create!(
        experiment: @experiment,
        window_start: window_start,
        window_end: window_end,
        status: status,
        results: {
          metric_contract_key: @experiment.metric_contract_key,
          attribution_window_hours: @experiment.attribution_window_hours,
          variants: variants,
          treatment_lift: treatment_lift(variants)
        },
        limitations: limitations(status),
        generated_at: @at
      )
    end

    private

    def fresh_cached_readout
      latest = @experiment.growth_readouts.order(generated_at: :desc).first
      return nil unless latest&.generated_at && latest.generated_at >= @at - FRESHNESS_WINDOW

      latest_assignment_change = @experiment.experiment_assignments.maximum(
        Arel.sql("GREATEST(assigned_at, COALESCE(exposed_at, assigned_at))")
      )
      latest_event = Event.where(experiment_id: @experiment.id).maximum(:occurred_at)
      latest_input = [latest_assignment_change, latest_event].compact.max
      return latest if latest_input.nil? || latest.generated_at >= latest_input

      nil
    end

    def variant_results(assignments, window_start:, window_end:)
      @experiment.experiment_variants.order(:key).map do |variant|
        variant_assignments = assignments.select { |assignment| assignment.experiment_variant_id == variant.id }
        exposed = variant_assignments.select do |assignment|
          assignment.exposed_at.present? && assignment.exposed_at.between?(window_start, window_end)
        end
        converted_unit_ids = converted_unit_ids_for(exposed, window_end: window_end)
        exposure_count = exposed.length
        conversion_count = converted_unit_ids.length

        {
          id: variant.id,
          key: variant.key,
          control: variant.control,
          assignment_count: variant_assignments.length,
          exposure_count: exposure_count,
          conversion_count: conversion_count,
          conversion_rate: exposure_count.positive? ? (conversion_count.to_f / exposure_count).round(4) : 0.0
        }
      end
    end

    def converted_unit_ids_for(assignments, window_end:)
      return [] if assignments.empty?

      assignment_by_unit = assignments.index_by(&:unit_id)
      start_at = @experiment.starts_at || assignments.map(&:eligible_at).min
      Event.where(
        event_type: @experiment.conversion_event_name,
        experiment_id: @experiment.id,
        subject_id: assignment_by_unit.keys,
        occurred_at: start_at..window_end
      ).filter_map do |event|
        assignment = assignment_by_unit[event.subject_id]
        next unless assignment
        next unless event.variant_id == assignment.experiment_variant_id
        attribution_end = assignment.eligible_at + @experiment.attribution_window_hours.hours
        next unless event.occurred_at.between?(assignment.eligible_at, attribution_end)
        next if event.occurred_at < assignment.exposed_at

        event.subject_id
      end.uniq
    end

    def treatment_lift(variants)
      control = variants.find { |variant| variant.fetch(:control) }
      treatment = variants.find { |variant| !variant.fetch(:control) }
      return nil unless control && treatment

      control_rate = control.fetch(:conversion_rate)
      return nil unless control_rate.positive?

      (((treatment.fetch(:conversion_rate) - control_rate) / control_rate) * 100).round(2)
    end

    def limitations(status)
      [
        ("Minimum exposure threshold has not been met for every variant." if status == "insufficient_evidence"),
        "Results are descriptive; no statistical significance test is applied.",
        "Only the experiment's registered primary metric is included."
      ].compact
    end
  end
end
