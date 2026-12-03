# frozen_string_literal: true

require "json"
require_relative "error"

module KitApi
  class ResponseParser
    def self.call(status:, headers:, body:)
      if status == 429
        hint = headers.find { |name, _| name.casecmp?("retry-after") }&.last.to_s
        raise RateLimited.new(retry_after: hint.to_i) if hint.match?(/\A\d{1,5}\z/)

        raise RateLimited
      end
      raise Unauthorized if status == 401
      raise NotFound if status == 404
      raise ServerError if status >= 500
      raise Error.new("Unexpected Kit response", status: status) unless (200..299).cover?(status)

      JSON.parse(body)
    rescue JSON::ParserError
      raise SchemaError
    end
  end
end
