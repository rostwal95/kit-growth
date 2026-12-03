# frozen_string_literal: true

class RecordBroadcastOpenJob < ApplicationJob
  queue_as :default

  def perform(recipient_id:, occurred_at:)
    Tracking::BroadcastEngagement.record!(recipient_id: recipient_id, occurred_at: occurred_at,
      event_name: "email_open", source: "pixel")
  end
end
