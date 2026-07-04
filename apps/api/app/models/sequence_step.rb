# frozen_string_literal: true

class SequenceStep < ApplicationRecord
  belongs_to :sequence

  validates :position, presence: true
  validates :subject, presence: true
  validates :document, presence: true
end
