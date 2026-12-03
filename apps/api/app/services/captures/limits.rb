# frozen_string_literal: true

require "openssl"

module Captures
  module Limits
    SUBMISSION_LIMIT = 20
    SUBMISSION_WINDOW = 1.minute
    CONFIRMATIONS_PER_ADDRESS = 3
    CONFIRMATION_WINDOW = 24.hours

    CHECK = <<~LUA.freeze
      local count = tonumber(redis.call('GET', KEYS[1]) or '0')
      local limit = tonumber(ARGV[1])
      local window = tonumber(ARGV[2])
      if count >= limit then
        return math.max(redis.call('TTL', KEYS[1]), 1)
      end
      if count == 0 then
        redis.call('SET', KEYS[1], 1, 'EX', window)
      else
        redis.call('INCR', KEYS[1])
      end
      return 0
    LUA

    def self.submission_retry_after(capture:, ip:)
      key = private_key("submission", "#{capture.class.name}/#{capture.id}/#{ip}")
      retry_after(key, SUBMISSION_LIMIT, SUBMISSION_WINDOW)
    end

    def self.allow_confirmation?(address)
      key = private_key("confirmation", address.strip.downcase)
      retry_after(key, CONFIRMATIONS_PER_ADDRESS, CONFIRMATION_WINDOW).nil?
    end

    def self.private_key(purpose, identity)
      secret = Rails.application.key_generator.generate_key("capture-limits/#{purpose}")
      digest = OpenSSL::HMAC.hexdigest("SHA256", secret, identity)
      "#{Rails.env}:capture:#{purpose}:#{digest}"
    end

    def self.retry_after(key, limit, window)
      seconds = Sidekiq.redis { |redis| redis.call("EVAL", CHECK, 1, key, limit, window.to_i) }
      seconds if seconds.positive?
    end

    private_class_method :private_key, :retry_after
  end
end
