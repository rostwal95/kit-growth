# frozen_string_literal: true

class EventProjection < ApplicationRecord
  belongs_to :workspace

  validates :event_id, presence: true
  validates :projected_at, presence: true
end
