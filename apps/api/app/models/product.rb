# frozen_string_literal: true

class Product < ApplicationRecord
  belongs_to :workspace
  has_many :purchases, dependent: :destroy

  validates :name, presence: true
  validates :status, presence: true
  validates :price_cents, presence: true
  validates :currency, presence: true
end
