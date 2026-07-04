# frozen_string_literal: true

class FeatureFlag < ApplicationRecord
  validates :key, presence: true, uniqueness: true
  validates :enabled, :kill_switch, inclusion: { in: [true, false] }
end
