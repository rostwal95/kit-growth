# frozen_string_literal: true

require "openssl"

module WelcomeSequenceHealth
  module Signature
    TOLERANCE_SECONDS = 5.minutes.to_i

    def self.sign(body, connection_id:, now: Time.current)
      timestamp = now.to_i.to_s
      "t=#{timestamp},v1=#{digest(body, timestamp, connection_id)}"
    end

    def self.valid?(body, header, connection_id:, now: Time.current)
      pairs = header.to_s.split(",").map { |part| part.strip.split("=", 2) }
      timestamps = pairs.filter_map { |key, value| value if key == "t" }
      return false unless timestamps.one? && timestamps.first.match?(/\A[0-9]{1,12}\z/)

      timestamp = timestamps.first
      return false if (now.to_i - timestamp.to_i).abs > TOLERANCE_SECONDS

      expected = digest(body, timestamp, connection_id)
      pairs.any? { |key, value| key == "v1" && ActiveSupport::SecurityUtils.secure_compare(value.to_s, expected) }
    end

    def self.digest(body, timestamp, connection_id)
      key = Rails.application.key_generator.generate_key("welcome-sequence-fixture:#{connection_id}", 32)
      OpenSSL::HMAC.hexdigest("sha256", key, "#{timestamp}.#{body}")
    end
    private_class_method :digest
  end
end
