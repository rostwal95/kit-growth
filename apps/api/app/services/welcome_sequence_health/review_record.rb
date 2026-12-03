# frozen_string_literal: true

require "digest"
require "json"

module WelcomeSequenceHealth
  module ReviewRecord
    def self.digest(record)
      payload = record.reject { |key, _| key == "evidence_digest" }
      Digest::SHA256.hexdigest(JSON.generate(canonicalize(payload)))
    end

    def self.canonicalize(value)
      case value
      when Hash then value.sort.to_h.transform_values { |entry| canonicalize(entry) }
      when Array then value.map { |entry| canonicalize(entry) }
      else value
      end
    end
    private_class_method :canonicalize
  end
end
