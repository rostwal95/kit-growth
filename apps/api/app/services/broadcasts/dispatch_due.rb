# frozen_string_literal: true

module Broadcasts
  class DispatchDue
    ENQUEUE_LEASE = 1.minute
    BATCH_LIMIT = 100

    def self.call(batch_id: nil)
      now = Time.current
      candidates = BroadcastSendBatch.due(now)
      candidates = candidates.where(id: batch_id) if batch_id
      candidates = candidates.where(last_enqueued_at: nil)
        .or(candidates.where(last_enqueued_at: ..(now - ENQUEUE_LEASE)))

      candidates.order(:run_at, :id).limit(BATCH_LIMIT).pluck(:id).each do |id|
        dispatch(id)
      end
    end

    def self.dispatch(id)
      BroadcastSendBatch.transaction do
        now = Time.current
        batch = BroadcastSendBatch.due(now).lock("FOR UPDATE SKIP LOCKED").find_by(id: id)
        next unless batch
        next if batch.last_enqueued_at&.after?(now - ENQUEUE_LEASE)

        batch.update!(last_enqueued_at: now) if BroadcastSendBatchJob.perform_later(batch.id)
      end
    rescue ActiveJob::EnqueueError, RedisClient::Error, ConnectionPool::TimeoutError => error
      Rails.logger.warn("Broadcast dispatch unavailable error=#{error.class.name} batch_id=#{id}")
    end

    private_class_method :dispatch
  end
end
