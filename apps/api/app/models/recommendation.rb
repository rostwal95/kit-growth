# frozen_string_literal: true

class Recommendation < ApplicationRecord
  belongs_to :workspace

  validates :recommended_creator_name, presence: true
  validates :recommended_creator_url, presence: true
  validates :status, presence: true
end
