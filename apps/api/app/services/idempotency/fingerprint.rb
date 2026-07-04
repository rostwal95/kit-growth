# frozen_string_literal: true

require "digest"
require "json"

module Idempotency
  module Fingerprint
    module_function

    def call(operation:, payload:)
      Digest::SHA256.hexdigest(JSON.generate(canonicalize(operation: operation, payload: payload)))
    end

    def canonicalize(value)
      case value
      when Hash
        value.stringify_keys.sort.to_h.transform_values { |entry| canonicalize(entry) }
      when Array
        value.map { |entry| canonicalize(entry) }
      else
        value
      end
    end
  end
end
