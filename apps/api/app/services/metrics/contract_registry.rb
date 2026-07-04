# frozen_string_literal: true

require "yaml"

module Metrics
  class ContractRegistry
    REQUIRED_KEYS = %w[
      key version name description owner unit_of_analysis eligible_population numerator denominator attribution_window
      exclusions dimensions source_events freshness_expectation known_limitations
    ].freeze

    class << self
      def all
        @all ||= contract_paths.map { |path| load_contract(path) }.sort_by { |contract| contract.fetch("key") }
      end

      def find(key)
        all.find { |contract| contract.fetch("key") == key.to_s }
      end

      def reset!
        @all = nil
      end

      private

      def contract_paths
        Rails.root.glob("config/metric_contracts/*.yml")
      end

      def load_contract(path)
        contract = YAML.safe_load_file(path, aliases: false)
        missing = REQUIRED_KEYS.reject { |key| contract.key?(key) }
        raise ArgumentError, "#{path.basename} is missing: #{missing.join(', ')}" if missing.any?

        unknown_events = Array(contract.fetch("source_events")) - Measurement::EventRegistry.names
        if unknown_events.any?
          raise ArgumentError, "#{path.basename} references unknown events: #{unknown_events.join(', ')}"
        end

        contract.deep_stringify_keys.freeze
      end
    end
  end
end
