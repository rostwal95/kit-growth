# frozen_string_literal: true

class WelcomeSequenceDeliveryAttempt < ApplicationRecord
  EXPIRY = 45.seconds

  belongs_to :welcome_sequence_delivery, inverse_of: :attempts
  scope :pending, -> { where(status: "queued") }

  attr_readonly :welcome_sequence_delivery_id, :number, :operation, :request_id, :queued_at

  def expired?(at = Time.current)
    status == "queued" && queued_at <= at - EXPIRY
  end

  # Caller holds the monitor lock. Event insertion, outcome and the attempt commit together.
  def finish!(status:, error_code: nil, event_count: 0, duplicate_count: 0, queue_age_ms: nil, processing_ms: nil)
    attributes = { status: status, error_code: error_code, event_count: event_count, duplicate_count: duplicate_count,
      queue_age_ms: queue_age_ms, processing_ms: processing_ms, processed_at: Time.current }
    update!(attributes)
    welcome_sequence_delivery.update!(**attributes, attempt_count: number)
  end
end
