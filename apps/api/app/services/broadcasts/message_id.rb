# frozen_string_literal: true

module Broadcasts
  module MessageId
    def self.for(recipient, content:)
      key = Rails.application.key_generator.generate_key("broadcast-message-id", 32)
      digest = OpenSSL::HMAC.hexdigest("SHA256", key, recipient.id)
      domain = content["message_id_domain"] || DeliverySettings.message_id_domain(sender_email(content))
      "broadcast-#{digest}@#{domain}"
    end

    def self.sender_email(content)
      content["sender_email"] || content["from_email"].presence || ENV.fetch("MAILER_FROM", "no-reply@kit.local")
    end
  end
end
