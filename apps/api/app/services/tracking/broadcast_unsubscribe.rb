# frozen_string_literal: true

module Tracking
  module BroadcastUnsubscribe
    PURPOSE = :broadcast_unsubscribe_relationship
    VALID_STATUSES = %w[sending sent uncertain].freeze

    def self.link_for(recipient, endpoint:)
      uri = endpoint.dup
      token = recipient.signed_id(purpose: PURPOSE)
      uri.query = URI.encode_www_form(token: token)
      uri.to_s
    end

    def self.recipient_for(token)
      return unless token.is_a?(String) && token.present? && token.bytesize <= 2.kilobytes

      recipient = BroadcastRecipient.find_signed(token, purpose: PURPOSE)
      return unless recipient && VALID_STATUSES.include?(recipient.status)

      batch = recipient.send_batch
      subscriber = recipient.subscriber
      recipient if subscriber && batch && batch.broadcast&.workspace_id == batch.workspace_id &&
        subscriber.workspace_id == batch.workspace_id && subscriber.email == recipient.email
    end

    def self.unsubscribe(token)
      recipient = recipient_for(token)
      return false unless recipient

      subscriber = recipient.subscriber
      changed = false
      valid = subscriber.with_lock do
        recipient.reload
        next false unless VALID_STATUSES.include?(recipient.status) && subscriber.email == recipient.email &&
          subscriber.workspace_id == recipient.send_batch.workspace_id

        unless subscriber.unsubscribed? || subscriber.bounced?
          subscriber.update!(status: "unsubscribed")
          changed = true
        end
        true
      end
      record_engagement(recipient) if changed && recipient.status == "sent"
      valid
    rescue ActiveRecord::RecordNotFound
      false
    end

    def self.record_engagement(recipient)
      BroadcastEngagement.record!(recipient_id: recipient.id, event_name: "email_unsubscribe", source: "broadcast_unsubscribe")
    rescue StandardError => error
      Rails.logger.warn("Broadcast unsubscribe event unavailable error=#{error.class.name} recipient_id=#{recipient.id}")
    end
    private_class_method :record_engagement
  end
end
