# frozen_string_literal: true

class ExperimentVariant < ApplicationRecord
  belongs_to :experiment
  has_many :experiment_assignments, dependent: :restrict_with_exception

  validates :key, :name, presence: true
  validates :key, uniqueness: { scope: :experiment_id }
  validates :allocation_weight,
    numericality: { only_integer: true, greater_than: 0, less_than_or_equal_to: 10_000 }
end
