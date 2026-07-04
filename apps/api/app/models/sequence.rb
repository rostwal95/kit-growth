# frozen_string_literal: true

class Sequence < ApplicationRecord
  belongs_to :workspace
  has_many :sequence_steps, dependent: :destroy

  validates :name, presence: true
  validates :status, presence: true
end
