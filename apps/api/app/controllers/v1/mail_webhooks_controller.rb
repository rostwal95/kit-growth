# frozen_string_literal: true

module V1
  class MailWebhooksController < ApplicationController
    def mailpit
      handle_webhook(provider: "mailpit")
    end

    def mailhog
      handle_webhook(provider: "mailhog")
    end

    private

    def handle_webhook(provider:)
      payload = payload_from_request
      event_type = normalize_event_type(payload)
      return head :accepted if event_type.blank?

      recipient = find_recipient(payload)
      workspace_id = extract_workspace_id(payload, recipient)
      return head :accepted if workspace_id.blank?

      content_id = extract_broadcast_id(payload, recipient)
      subscriber_id = extract_subscriber_id(payload, recipient)
      occurred_at = parse_timestamp(payload) || Time.current
      event_id = webhook_event_id(
        provider: provider,
        payload: payload,
        event_type: event_type,
        workspace_id: workspace_id,
        occurred_at: occurred_at
      )

      begin
        IngestEventJob.perform_later(
          event_id: event_id,
          workspace_id: workspace_id,
          event_type: event_type,
          payload: {
            provider: provider,
            raw: payload
          },
          occurred_at: occurred_at,
          source: "#{provider}_webhook",
          subscriber_id: subscriber_id,
          content_type: "broadcast",
          content_id: content_id
        )
      rescue RedisClient::CannotConnectError
        IngestEventJob.perform_now(
          event_id: event_id,
          workspace_id: workspace_id,
          event_type: event_type,
          payload: {
            provider: provider,
            raw: payload,
            inline_fallback: true
          },
          occurred_at: occurred_at,
          source: "#{provider}_webhook",
          subscriber_id: subscriber_id,
          content_type: "broadcast",
          content_id: content_id
        )
      end

      head :accepted
    end

    def payload_from_request
      payload = params.to_unsafe_h.except("controller", "action")
      raw = request.raw_post.to_s
      parsed = {}
      if raw.present?
        begin
          parsed = JSON.parse(raw)
        rescue JSON::ParserError
          parsed = {}
        end
      end

      if parsed.is_a?(Hash)
        payload = payload.merge(parsed)
      elsif payload.blank? && parsed.present?
        payload = { "data" => parsed }
      end

      payload
    end

    def normalize_event_type(payload)
      event = payload["event"] || payload["event_type"] || payload["type"] || payload["Event"] || payload["eventType"]
      case event.to_s.downcase
      when "open", "opened"
        "email_open"
      when "click", "clicked"
        "email_click"
      else
        nil
      end
    end

    def webhook_event_id(provider:, payload:, event_type:, workspace_id:, occurred_at:)
      provider_event_id = payload["event_id"] || payload["eventId"] || payload["id"] || payload["ID"]
      message_id = payload["message_id"] || payload["messageId"] || payload["MessageID"] || payload.dig("Message", "ID")

      Measurement::EventId.deterministic(
        provider,
        provider_event_id,
        message_id,
        workspace_id,
        event_type,
        occurred_at.iso8601(6),
        payload
      )
    end

    def extract_workspace_id(payload, recipient)
      return recipient.send_batch.workspace_id if recipient&.send_batch

      payload["workspace_id"] ||
        payload["workspaceId"] ||
        request.headers["X-Workspace-ID"] ||
        header_value(payload, "X-Kit-Workspace-ID")
    end

    def extract_broadcast_id(payload, recipient)
      return recipient.send_batch.broadcast_id if recipient&.send_batch

      payload["broadcast_id"] ||
        payload["broadcastId"] ||
        payload["content_id"] ||
        header_value(payload, "X-Kit-Broadcast-ID")
    end

    def extract_subscriber_id(payload, recipient)
      return recipient.subscriber_id if recipient

      payload["subscriber_id"] ||
        payload["subscriberId"] ||
        header_value(payload, "X-Kit-Subscriber-ID")
    end

    def parse_timestamp(payload)
      value = payload["timestamp"] || payload["occurred_at"] || payload["time"] || payload["created_at"]
      return if value.blank?

      Time.zone.parse(value.to_s)
    rescue ArgumentError
      nil
    end

    def find_recipient(payload)
      recipient_id = payload["recipient_id"] || payload["broadcast_recipient_id"] || payload["recipientId"]
      recipient_id ||= header_value(payload, "X-Kit-Recipient-ID")
      if recipient_id.present?
        return BroadcastRecipient.find_by(id: recipient_id)
      end

      message_id = payload["message_id"] || payload["messageId"] || payload["MessageID"] || payload.dig("Message", "ID")
      message_id ||= header_value(payload, "Message-ID")
      if message_id.present?
        return BroadcastRecipient.find_by(provider_message_id: message_id)
      end

      email = payload["email"] || payload["recipient"] || payload["to"]
      email ||= Array(payload.dig("To")).first
      email ||= Array(payload.dig("to")).first
      return if email.blank?

      BroadcastRecipient.where(email: email).order(created_at: :desc).first
    end

    def header_value(payload, key)
      headers = payload["headers"] || payload["Headers"]
      return if headers.blank?

      if headers.is_a?(Hash)
        value = headers[key] || headers[key.downcase] || headers[key.upcase]
        return value.first if value.is_a?(Array)

        return value
      end

      if headers.is_a?(Array)
        header = headers.find do |entry|
          name = entry["name"] || entry["Name"] || entry["key"] || entry["Key"]
          name.to_s.casecmp(key).zero?
        end
        return header["value"] || header["Value"] if header
      end

      nil
    end
  end
end
