# frozen_string_literal: true

class DailyRollup < ApplicationRecord
  belongs_to :workspace

  validates :day, presence: true
  validates :metric, presence: true
end
