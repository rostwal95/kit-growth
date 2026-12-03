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
      assignments = @experiment.experiment_assignments.includes(:experiment_variant).to_a
      window_start = @experiment.starts_at || assignments.map(&:eligible_at).compact.min || @experiment.created_at
      exposure_cutoff = [@experiment.ends_at, @at].compact.min
      variants = variant_results(assignments, window_start: window_start, exposure_cutoff: exposure_cutoff)
      minimum_met = variants.all? { |variant| variant.fetch(:mature_exposure_count) >= @experiment.minimum_sample_size }
      pending_exposures = variants.sum { |variant| variant.fetch(:pending_exposure_count) }
      status = if !minimum_met
        "insufficient_evidence"
      elsif @experiment.status == "completed" && pending_exposures.zero?
        "decision_ready"
      else
        "directional"
      end

      results = {
        metric_contract_key: @experiment.metric_contract_key,
        attribution_window_hours: @experiment.attribution_window_hours,
        conversion_event_count: conversion_events(assignments.map(&:unit_id)).where(occurred_at: ..@at).count,
        variants: variants,
        treatment_lift: treatment_lift(variants)
      }
      cached = fresh_cached_readout(status, results)
      return cached if cached

      GrowthReadout.create!(
        experiment: @experiment,
        window_start: window_start,
        window_end: @at,
        status: status,
        results: results,
        limitations: limitations(status, pending_exposures),
        generated_at: @at
      )
    end

    private

    def fresh_cached_readout(status, results)
      latest = @experiment.growth_readouts
        .where(generated_at: [@experiment.updated_at, @at - FRESHNESS_WINDOW].max..@at)
        .order(generated_at: :desc).first
      return latest if latest&.status == status && latest.results == results.deep_stringify_keys
    end

    def variant_results(assignments, window_start:, exposure_cutoff:)
      @experiment.experiment_variants.order(:key).map do |variant|
        variant_assignments = assignments.select { |assignment| assignment.experiment_variant_id == variant.id }
        exposed = variant_assignments.select do |assignment|
          assignment.exposed_at.present? && assignment.exposed_at.between?(window_start, exposure_cutoff)
        end
        mature = exposed.select { |assignment| attribution_end(assignment) <= @at }
        conversion_count = converted_unit_ids_for(mature).length

        {
          id: variant.id,
          key: variant.key,
          control: variant.control,
          assignment_count: variant_assignments.length,
          exposure_count: exposed.length,
          mature_exposure_count: mature.length,
          pending_exposure_count: exposed.length - mature.length,
          conversion_count: conversion_count,
          conversion_rate: mature.any? ? (conversion_count.to_f / mature.length).round(4) : 0.0
        }
      end
    end

    def converted_unit_ids_for(assignments)
      return [] if assignments.empty?

      assignment_by_unit = assignments.index_by(&:unit_id)
      events = conversion_events(assignment_by_unit.keys).where(occurred_at: ..@at)
      if canonical_capture?
        events = events.order(:occurred_at, :id).to_a.uniq(&:workspace_id)
      end
      events.filter_map do |event|
        assignment = assignment_by_unit[event.subject_id]
        next unless assignment
        next if !canonical_capture? && event.variant_id != assignment.experiment_variant_id
        next unless event.occurred_at.between?(assignment.eligible_at, attribution_end(assignment))
        next if event.occurred_at < assignment.exposed_at

        event.subject_id
      end.uniq
    end

    def attribution_end(assignment)
      assignment.eligible_at + @experiment.attribution_window_hours.hours
    end

    def canonical_capture?
      @experiment.conversion_event_name == "capture_published"
    end

    def conversion_events(unit_ids)
      scope = Event.where(event_type: @experiment.conversion_event_name, workspace_id: unit_ids, subject_id: unit_ids)
      return scope.where(experiment_id: @experiment.id) unless canonical_capture?

      scope.where(source: "product_action").or(scope.where(experiment_id: @experiment.id))
    end

    def treatment_lift(variants)
      control = variants.find { |variant| variant.fetch(:control) }
      treatment = variants.find { |variant| !variant.fetch(:control) }
      return nil unless control && treatment

      control_rate = control.fetch(:conversion_rate)
      return nil unless control_rate.positive? && treatment.fetch(:mature_exposure_count).positive?

      (((treatment.fetch(:conversion_rate) - control_rate) / control_rate) * 100).round(2)
    end

    def limitations(status, pending_exposures)
      [
        ("Minimum exposure threshold has not been met for fully observed workspaces in every variant." if status == "insufficient_evidence"),
        ("Pending workspaces enter the conversion rate when their attribution windows close." if pending_exposures.positive?),
        "Results are descriptive; no statistical significance test is applied.",
        "Only the experiment's registered primary metric is included."
      ].compact
    end
  end
end
