# frozen_string_literal: true

class Purchase < ApplicationRecord
  belongs_to :workspace
  belongs_to :product
  belongs_to :subscriber, optional: true

  validates :amount_cents, presence: true
  validates :currency, presence: true
  validates :occurred_at, presence: true
end
