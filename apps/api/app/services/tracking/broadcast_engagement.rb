# frozen_string_literal: true

require "uri"

module Tracking
  class BroadcastEngagement
    PIXEL_PURPOSE = :broadcast_open
    LOCAL_ENDPOINT = "http://localhost:3001/v1/pixel.gif"

    def self.pixel_url(recipient)
      endpoint = ENV["TRACKING_PIXEL_ENDPOINT"].presence
      endpoint ||= LOCAL_ENDPOINT if Rails.env.development? || Rails.env.test?
      return unless endpoint

      uri = URI.parse(endpoint)
      return unless uri.is_a?(URI::HTTP) && uri.host.present? && uri.userinfo.nil? && uri.query.nil? && uri.fragment.nil?

      token = recipient.signed_id(purpose: PIXEL_PURPOSE, expires_in: 30.days)
      uri.query = URI.encode_www_form(token: token)
      uri.to_s
    rescue URI::InvalidURIError
      nil
    end

    def self.find_pixel_recipient(token)
      return unless token.is_a?(String) && token.present? && token.bytesize <= 2.kilobytes

      recipient = BroadcastRecipient.find_signed(token, purpose: PIXEL_PURPOSE)
      recipient if recipient&.status == "sent"
    end

    def self.enqueue_open(recipient_id:, occurred_at: Time.current)
      return true unless EventStore.certified_for_experiments?

      RecordBroadcastOpenJob.perform_later(recipient_id: recipient_id, occurred_at: occurred_at)
    end

    def self.record!(recipient_id:, event_name:, source:, occurred_at: Time.current, require_current_address: false)
      return unless EventStore.certified_for_experiments?

      event_id = Measurement::EventId.deterministic("broadcast_engagement", recipient_id, event_name)
      BroadcastRecipient.transaction do
        # Duplicate opens can be queued with different observation times.
        # Serialize the first write without taking a row lock on the recipient,
        # since delivery locks the subscriber before updating that recipient.
        lock_engagement(event_id)
        next if Event.exists?(id: event_id)

        recipient = BroadcastRecipient.includes(:subscriber, send_batch: :broadcast).find_by(id: recipient_id, status: "sent")
        batch = recipient&.send_batch
        next unless batch && recipient.subscriber&.workspace_id == batch.workspace_id &&
          batch.broadcast&.workspace_id == batch.workspace_id
        next if require_current_address && recipient.subscriber.email != recipient.email

        IngestEventJob.perform_now(
          event_id: event_id,
          workspace_id: batch.workspace_id,
          event_name: event_name,
          subscriber_id: recipient.subscriber_id,
          content_type: "broadcast",
          content_id: batch.broadcast_id,
          occurred_at: occurred_at,
          source: source
        )
      end
    end

    def self.lock_engagement(event_id)
      BroadcastRecipient.connection_pool.with_connection do |connection|
        connection.execute("SELECT pg_advisory_xact_lock(hashtextextended(#{connection.quote(event_id)}, 0))")
      end
    end
    private_class_method :lock_engagement
  end
end
