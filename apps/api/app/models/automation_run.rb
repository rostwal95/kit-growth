# frozen_string_literal: true

class AutomationRun < ApplicationRecord
  belongs_to :automation
  belongs_to :subscriber

  validates :state, presence: true
  validates :status, presence: true
end
