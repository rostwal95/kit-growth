# frozen_string_literal: true

module Idempotency
  class Coordinator
    Reservation = Struct.new(:status, :record, keyword_init: true)

    class << self
      def reserve!(workspace:, key:, fingerprint:, ttl: 24.hours)
        inserted = IdempotencyKey.insert_all(
          [{
            workspace_id: workspace.id,
            key: key,
            request_fingerprint: fingerprint,
            response: nil,
            expires_at: ttl.from_now,
            created_at: Time.current
          }],
          unique_by: :index_idempotency_keys_on_workspace_id_and_key,
          returning: %w[id]
        )

        record = IdempotencyKey.find_by!(workspace: workspace, key: key)
        return Reservation.new(status: :acquired, record: record) if inserted.rows.any?
        return Reservation.new(status: :expired, record: record) if record.expires_at.past?
        return Reservation.new(status: :conflict, record: record) if record.request_fingerprint != fingerprint
        return Reservation.new(status: :replay, record: record) if record.response.present?

        Reservation.new(status: :in_progress, record: record)
      end

      def complete!(reservation, response:)
        reservation.record.update!(response: response)
      end
    end
  end
end
