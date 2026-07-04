# frozen_string_literal: true

class Automation < ApplicationRecord
  belongs_to :workspace
  has_many :automation_runs, dependent: :destroy

  validates :name, presence: true
  validates :status, presence: true
  validates :definition, presence: true
end
