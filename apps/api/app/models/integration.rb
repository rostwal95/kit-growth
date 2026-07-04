# frozen_string_literal: true

class Integration < ApplicationRecord
  belongs_to :workspace

  validates :provider, presence: true
  validates :status, presence: true
end
