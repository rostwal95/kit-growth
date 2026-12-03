# frozen_string_literal: true

require "base64"
require "openssl"

module Broadcasts
  module SendgridFeedback
    MAX_BODY_BYTES = 1.megabyte
    SIGNATURE_MAX_AGE = 25.hours
    CLOCK_SKEW = 5.minutes
    PERMANENT_ADDRESS_STATUS = /\A5\.1\.[1236]\z/
    MESSAGE_ID = /\Abroadcast-[0-9a-f]{64}@[a-z0-9.-]{1,253}\z/
    EVENT_ID = /\A[A-Za-z0-9_=-]{1,256}\z/
    ELIGIBLE_DELIVERIES = %w[sending sent uncertain].freeze

    def self.valid_signature?(public_key:, signature:, timestamp:, body:)
      return false unless timestamp.is_a?(String) && timestamp.match?(/\A\d{1,12}\z/)
      return false unless signature.is_a?(String) && signature.bytesize <= 128

      signed_at = Time.at(timestamp.to_i)
      return false unless signed_at.between?(SIGNATURE_MAX_AGE.ago, CLOCK_SKEW.from_now)

      key = OpenSSL::PKey.read(Base64.strict_decode64(public_key))
      return false unless key.is_a?(OpenSSL::PKey::EC) && key.group.curve_name == "prime256v1" && !key.private?

      key.verify("SHA256", Base64.strict_decode64(signature), timestamp.b + body.b)
    rescue ArgumentError, OpenSSL::OpenSSLError
      false
    end

    def self.normalize(event)
      return unless event.is_a?(Hash)

      kind = classify(event)
      return unless kind

      email = event["email"]
      event_id = event["sg_event_id"]
      message_id = event["smtp-id"]
      seconds = event["timestamp"].to_s
      return unless email.is_a?(String) && email.present? && email.bytesize <= 254 &&
        event_id.is_a?(String) && event_id.match?(EVENT_ID) && message_id.is_a?(String) && seconds.match?(/\A\d{1,12}\z/)

      message_id = message_id.delete_prefix("<").delete_suffix(">")
      return unless message_id.match?(MESSAGE_ID)

      occurred_at = Time.at(seconds.to_i).utc
      return unless occurred_at <= CLOCK_SKEW.from_now

      {
        "event_id" => event_id,
        "kind" => kind,
        "message_id" => message_id,
        "address_digest" => address_digest(email),
        "occurred_at" => occurred_at.iso8601
      }
    end

    def self.apply(observation)
      matches = BroadcastRecipient.includes(:subscriber, send_batch: :broadcast)
        .where(provider_message_id: observation.fetch("message_id"), status: ELIGIBLE_DELIVERIES).limit(2).to_a
      return unless matches.one?

      recipient = matches.first
      batch = recipient.send_batch
      subscriber = recipient.subscriber
      return unless batch && batch.broadcast&.workspace_id == batch.workspace_id && subscriber&.workspace_id == batch.workspace_id
      return unless address_digest(recipient.email) == observation.fetch("address_digest")

      Workspace.find(batch.workspace_id).with_lock("FOR SHARE") do
        subscriber.with_lock do
          next unless subscriber.email == recipient.email

          kind = observation.fetch("kind")
          occurred_at = Time.iso8601(observation.fetch("occurred_at"))
          result = IngestEventJob.perform_now(
            event_id: Measurement::EventId.deterministic("sendgrid_feedback", batch.workspace_id, observation.fetch("event_id")),
            workspace_id: batch.workspace_id,
            event_name: kind,
            subscriber_id: subscriber.id,
            content_type: "broadcast",
            content_id: batch.broadcast_id,
            occurred_at: occurred_at,
            source: "sendgrid"
          )
          suppress(subscriber, kind, occurred_at) if result.fetch(:inserted)
        end
      end
    rescue ActiveRecord::RecordNotFound
      # A creator may delete the recipient or workspace while delivery is queued.
      nil
    rescue EventStore::IdempotencyConflict
      Rails.logger.warn("SendGrid feedback event conflicts with an existing event")
      nil
    end

    def self.classify(event)
      return "email_complaint" if event["event"] == "spamreport"
      return unless event["event"] == "bounce" && event["type"] == "bounce"

      status = event["status"].to_s
      if status.match?(PERMANENT_ADDRESS_STATUS) ||
          (status.match?(/\A5\.\d{1,3}\.\d{1,3}\z/) && event["bounce_classification"] == "Invalid Address")
        "email_bounce"
      end
    end

    def self.suppress(subscriber, kind, occurred_at)
      if kind == "email_complaint"
        subscriber.update!(
          status: subscriber.bounced? ? "bounced" : "unsubscribed",
          complained_at: [subscriber.complained_at, occurred_at].compact.min
        )
      elsif !subscriber.bounced?
        subscriber.update!(status: "bounced")
      end
    end

    def self.address_digest(address)
      key = Rails.application.key_generator.generate_key("sendgrid-feedback-address", 32)
      OpenSSL::HMAC.hexdigest("SHA256", key, address.strip.downcase)
    end

    private_class_method :classify, :suppress, :address_digest
  end
end
