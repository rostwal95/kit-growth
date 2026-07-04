# frozen_string_literal: true

class Template < ApplicationRecord
  belongs_to :workspace, optional: true
  has_many :template_favorites, dependent: :destroy

  self.inheritance_column = nil # Disable STI for 'type' column

  validates :type, presence: true
  validates :name, presence: true
  validates :document, presence: true
end
