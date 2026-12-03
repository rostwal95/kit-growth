# frozen_string_literal: true

require_relative "error"

module KitApi
  class RetryPolicy
    RATE_LIMIT_BASE_DELAY = 60

    attr_reader :attempts

    def initialize(max_attempts: 3, base_delay: 0.05, sleeper: ->(_delay) {})
      @max_attempts = max_attempts
      @base_delay = base_delay
      @sleeper = sleeper
      @attempts = 0
    end

    def call
      @attempts += 1
      yield(@attempts)
    rescue Error => e
      raise unless e.retryable? && @attempts < @max_attempts

      base_delay = e.is_a?(RateLimited) ? RATE_LIMIT_BASE_DELAY : @base_delay
      @sleeper.call(e.retry_after || base_delay * (2**(@attempts - 1)))
      retry
    end
  end
end
