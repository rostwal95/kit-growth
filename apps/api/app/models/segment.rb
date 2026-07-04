# frozen_string_literal: true

class Segment < ApplicationRecord
  belongs_to :workspace

  validates :name, presence: true
  validates :rules, presence: true
end
