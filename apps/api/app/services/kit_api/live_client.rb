# frozen_string_literal: true

require_relative "error"

module KitApi
  class LiveClient
    attr_reader :last_attempt_count

    def initialize(api_key: ENV["KIT_API_KEY"], enabled: ENV["ENABLE_LIVE_KIT_API"] == "true")
      @api_key = api_key
      @enabled = enabled
      @last_attempt_count = 0
    end

    def method_missing(name, *)
      return super unless name == :account || name.to_s.start_with?("list_")

      unless @enabled && @api_key.present?
        raise LiveModeDisabled
      end

      raise LiveModeDisabled, "Live transport is intentionally absent; use KIT_API_MODE=fixture"
    end

    def respond_to_missing?(name, include_private = false)
      name == :account || name.to_s.start_with?("list_") || super
    end
  end
end
