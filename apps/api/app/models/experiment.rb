# frozen_string_literal: true

class Experiment < ApplicationRecord
  class InvalidTransition < StandardError; end

  STATUSES = %w[draft running paused completed].freeze

  has_many :experiment_variants, dependent: :destroy
  has_many :experiment_assignments, dependent: :restrict_with_exception
  has_many :growth_readouts, dependent: :destroy

  validates :key, :name, :hypothesis, :feature_flag_key, :metric_contract_key,
    :eligibility_event_name, :conversion_event_name, presence: true
  validates :key, uniqueness: true
  validates :status, inclusion: { in: STATUSES }
  validates :unit_type, inclusion: { in: %w[workspace] }
  validates :allocation_version, :minimum_sample_size, :attribution_window_hours,
    numericality: { only_integer: true, greater_than: 0 }
  validates :eligibility_event_name, :conversion_event_name,
    inclusion: { in: ->(_) { Measurement::EventRegistry.names } }
  validate :valid_time_window

  def running_at?(time = Time.current)
    status == "running" && (starts_at.nil? || starts_at <= time) && (ends_at.nil? || ends_at >= time)
  end

  def start!(at: Time.current)
    ensure_transition!(to: "running", from: %w[draft paused running])
    update!(status: "running", starts_at: starts_at || at)
  end

  def pause!
    ensure_transition!(to: "paused", from: %w[running paused])
    update!(status: "paused")
  end

  def complete!(at: Time.current)
    ensure_transition!(to: "completed", from: %w[running paused completed])
    update!(status: "completed", ends_at: ends_at || at)
  end

  private

  def ensure_transition!(to:, from:)
    return if from.include?(status)

    raise InvalidTransition, "Cannot transition experiment from #{status} to #{to}"
  end

  def valid_time_window
    return if starts_at.blank? || ends_at.blank? || ends_at >= starts_at

    errors.add(:ends_at, "must be on or after starts_at")
  end
end
