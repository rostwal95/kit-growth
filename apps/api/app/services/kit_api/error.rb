# frozen_string_literal: true

module KitApi
  class Error < StandardError
    attr_reader :status, :errors, :retry_after

    def initialize(message, status:, errors: nil, retry_after: nil)
      super(message)
      @status = status
      @errors = errors || [message]
      @retry_after = retry_after
    end

    def retryable?
      false
    end
  end

  class Unauthorized < Error
    def initialize(message = "Invalid Kit API credentials")
      super(message, status: 401)
    end
  end

  class NotFound < Error
    def initialize(message = "Kit resource not found")
      super(message, status: 404)
    end
  end

  class RateLimited < Error
    def initialize(message = "Kit rate limit reached", retry_after: nil)
      super(message, status: 429, retry_after: retry_after)
    end

    def retryable?
      true
    end
  end

  class ServerError < Error
    def initialize(message = "Kit service unavailable")
      super(message, status: 503)
    end

    def retryable?
      true
    end
  end

  class TimeoutError < Error
    def initialize(message = "Kit request timed out")
      super(message, status: 504)
    end

    def retryable?
      true
    end
  end

  class SchemaError < Error
    def initialize(message = "Kit response did not match the V4 contract")
      super(message, status: 502)
    end
  end

  class LiveModeDisabled < Error
    def initialize(message = "Live Kit API mode is disabled in this credential-free build")
      super(message, status: 503)
    end
  end
end
