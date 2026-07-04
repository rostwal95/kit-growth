# frozen_string_literal: true

class Event < ApplicationRecord
  belongs_to :workspace
  belongs_to :subscriber, optional: true

  alias_attribute :event_name, :event_type

  validates :day, presence: true
  validates :occurred_at, presence: true
  validates :event_type, presence: true, inclusion: { in: ->(_) { Measurement::EventRegistry.names } }
  validates :schema_version, numericality: { only_integer: true, greater_than: 0 }
  validates :source, presence: true
  validate :immutable_after_insert, on: :update

  private

  def immutable_after_insert
    errors.add(:base, "Events are immutable") if has_changes_to_save?
  end
end
