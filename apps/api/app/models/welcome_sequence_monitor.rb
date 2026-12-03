# frozen_string_literal: true

class WelcomeSequenceMonitor < ApplicationRecord
  belongs_to :workspace
  has_many :deliveries, class_name: "WelcomeSequenceDelivery", dependent: :delete_all, inverse_of: :welcome_sequence_monitor
  attr_readonly :workflow_key

  def workflow
    WelcomeSequenceHealth::Manifest::WORKFLOWS.fetch(workflow_key)
  end

  def active_deliveries
    deliveries.where(connection_id: connection_id)
  end
end
