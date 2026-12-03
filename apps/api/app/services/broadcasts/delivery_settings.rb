# frozen_string_literal: true

require "uri"

module Broadcasts
  module DeliverySettings
    class Unavailable < StandardError; end

    SAMPLE_POSTAL_ADDRESS = "The Sunday Dispatch (sample)\n100 Sample Lane\nDemo City, NY 00000"
    LOCAL_UNSUBSCRIBE_URL = "http://localhost:3001/v1/unsubscribe"

    def self.postal_address
      address = ENV["BROADCAST_POSTAL_ADDRESS"].to_s.strip.presence
      address ||= SAMPLE_POSTAL_ADDRESS if fixture_runtime?
      address || raise(Unavailable, "Configure a postal address before allowing broadcasts.")
    end

    def self.unsubscribe_endpoint
      value = ENV["BROADCAST_UNSUBSCRIBE_URL"].presence
      value ||= LOCAL_UNSUBSCRIBE_URL if fixture_runtime?
      uri = URI.parse(value.to_s)
      valid_scheme = uri.is_a?(URI::HTTPS) ||
        (fixture_runtime? && uri.is_a?(URI::HTTP) && %w[localhost 127.0.0.1 ::1].include?(uri.hostname))
      unless valid_scheme && uri.host.present? && uri.userinfo.nil? && uri.query.nil? && uri.fragment.nil?
        raise Unavailable, "Configure the broadcast unsubscribe HTTPS endpoint before allowing broadcasts."
      end

      uri
    rescue URI::InvalidURIError
      raise Unavailable, "Configure the broadcast unsubscribe HTTPS endpoint before allowing broadcasts."
    end

    def self.one_click_available?(uri)
      uri.is_a?(URI::HTTPS) && ENV["BROADCAST_DKIM_ONE_CLICK_SIGNED"] == "true"
    end

    def self.message_id_domain(sender_email)
      address = ENV["MAILER_FROM"].presence || sender_email
      domain = address.to_s.rpartition("@").last.downcase
      valid = domain.match?(/\A[a-z0-9-]+(?:\.[a-z0-9-]+)+\z/) && domain.bytesize <= 253
      synthetic = domain.end_with?(".local", ".localhost", ".test", ".invalid", ".example")
      return domain if valid && (fixture_runtime? || !synthetic)

      raise Unavailable, "Configure a sender address with a valid mail domain before allowing broadcasts."
    end

    def self.fixture_runtime?
      Rails.env.development? || Rails.env.test?
    end
    private_class_method :fixture_runtime?
  end
end
