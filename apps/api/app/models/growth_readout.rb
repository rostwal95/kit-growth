# frozen_string_literal: true

class GrowthReadout < ApplicationRecord
  STATUSES = %w[insufficient_evidence directional decision_ready].freeze

  belongs_to :experiment

  validates :window_start, :window_end, :generated_at, presence: true
  validates :status, inclusion: { in: STATUSES }
  validate :valid_window

  private

  def valid_window
    return if window_start.blank? || window_end.blank? || window_end >= window_start

    errors.add(:window_end, "must be on or after window_start")
  end
end
