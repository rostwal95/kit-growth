# frozen_string_literal: true

require "digest"
require "json"

module Measurement
  module EventId
    module_function

    def deterministic(*parts)
      digest = Digest::SHA256.hexdigest(JSON.generate(canonicalize(parts)))[0, 32]
      digest[12] = "5"
      digest[16] = %w[8 9 a b][digest[16].to_i(16) % 4]
      [digest[0, 8], digest[8, 4], digest[12, 4], digest[16, 4], digest[20, 12]].join("-")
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
