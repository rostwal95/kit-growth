# frozen_string_literal: true

class WelcomeSequenceDelivery < ApplicationRecord
  belongs_to :welcome_sequence_monitor, inverse_of: :deliveries
  has_many :attempts, class_name: "WelcomeSequenceDeliveryAttempt", dependent: :delete_all,
    inverse_of: :welcome_sequence_delivery

  attr_readonly :welcome_sequence_monitor_id, :connection_id, :request_id, :kind, :form_id, :sequence_id,
    :received_at, :fixture_version, :fixture_bodies, :fixture_sha256, :parent_receipt_id, :evidence_digest,
    :simulation_approved, :reviewed_by_user_id, :reviewed_at, :review_duration_ms, :repair_fixture_id, :fixture_plan

  validate :preserve_lookup_resolution

  def next_attempt!(operation:, request_id: nil)
    now = Time.current
    update!(status: "queued", error_code: nil, queued_at: now)
    attempts.create!(operation: operation, request_id: request_id, number: attempt_count + 1,
      status: "queued", queued_at: now)
  end

  private

  def preserve_lookup_resolution
    return unless lookup_trace_in_database && (will_save_change_to_lookup_trace? || will_save_change_to_resolved_fixture_bodies?)

    errors.add(:lookup_trace, "is pinned after the first evaluated replay")
  end
end
