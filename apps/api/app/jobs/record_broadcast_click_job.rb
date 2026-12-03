# frozen_string_literal: true

class RecordBroadcastClickJob < ApplicationJob
  queue_as :default

  def perform(recipient_id:, occurred_at:)
    Tracking::BroadcastEngagement.record!(recipient_id: recipient_id, occurred_at: occurred_at,
      event_name: "email_click", source: "click_link", require_current_address: true)
  end
end
