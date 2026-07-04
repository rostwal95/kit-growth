# frozen_string_literal: true

class Tag < ApplicationRecord
  belongs_to :workspace
  has_many :subscriber_tags, dependent: :destroy
  has_many :subscribers, through: :subscriber_tags

  scope :active, -> { where(discarded_at: nil) }

  validates :name, presence: true, uniqueness: { scope: :workspace_id }
end
