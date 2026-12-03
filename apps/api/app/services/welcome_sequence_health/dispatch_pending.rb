# frozen_string_literal: true

module WelcomeSequenceHealth
  module DispatchPending
    LEASE = 12.seconds
    BATCH_SIZE = 50

    def self.call
      now = Time.current
      pending = WelcomeSequenceDeliveryAttempt.pending.order(:queued_at)
      pending.where(queued_at: ..now - WelcomeSequenceDeliveryAttempt::EXPIRY).limit(BATCH_SIZE).each do |attempt|
        attempt.welcome_sequence_delivery.welcome_sequence_monitor.with_lock do
          attempt.reload
          attempt.finish!(status: "failed", error_code: "delivery_timed_out") if attempt.expired?(now)
        end
      end

      pending.where("queued_at > ?", now - WelcomeSequenceDeliveryAttempt::EXPIRY)
        .where("last_dispatched_at IS NULL OR last_dispatched_at <= ?", now - LEASE)
        .limit(BATCH_SIZE).each { |attempt| dispatch(attempt) }
    end

    def self.dispatch(attempt)
      now = Time.current
      claimed = WelcomeSequenceDeliveryAttempt.pending.where(id: attempt.id)
        .where("queued_at > ?", now - WelcomeSequenceDeliveryAttempt::EXPIRY)
        .where("last_dispatched_at IS NULL OR last_dispatched_at <= ?", now - LEASE)
        .update_all(last_dispatched_at: now)
      return if claimed.zero?
      return if WelcomeSequenceFixtureJob.perform_later(attempt.id)

      Rails.logger.warn("Welcome fixture dispatch deferred for attempt #{attempt.id}")
    rescue ActiveJob::EnqueueError, RedisClient::Error, ConnectionPool::TimeoutError
      Rails.logger.warn("Welcome fixture dispatch deferred for attempt #{attempt.id}")
    end
  end
end
