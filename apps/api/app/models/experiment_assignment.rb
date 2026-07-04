# frozen_string_literal: true

class ExperimentAssignment < ApplicationRecord
  IMMUTABLE_ATTRIBUTES = %w[
    experiment_id experiment_variant_id unit_type unit_id allocation_version eligible_at assigned_at
  ].freeze

  belongs_to :experiment
  belongs_to :experiment_variant

  validates :unit_type, inclusion: { in: %w[workspace] }
  validates :unit_id, :eligible_at, :assigned_at, presence: true
  validates :allocation_version, numericality: { only_integer: true, greater_than: 0 }
  validates :unit_id, uniqueness: { scope: %i[experiment_id unit_type] }
  validate :variant_belongs_to_experiment
  validate :allocation_identity_is_immutable, on: :update

  private

  def variant_belongs_to_experiment
    return if experiment_variant.blank? || experiment_variant.experiment_id == experiment_id

    errors.add(:experiment_variant, "must belong to the assigned experiment")
  end

  def allocation_identity_is_immutable
    changed = changes_to_save.keys & IMMUTABLE_ATTRIBUTES
    errors.add(:base, "Experiment assignment is immutable") if changed.any?
  end
end
