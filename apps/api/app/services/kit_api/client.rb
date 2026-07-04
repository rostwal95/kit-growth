# frozen_string_literal: true

module KitApi
  class Client
    def self.build(mode: ENV.fetch("KIT_API_MODE", "fixture"), simulate: nil)
      return FixtureClient.new(simulate: simulate) if mode == "fixture"
      return LiveClient.new if mode == "live"

      raise ArgumentError, "KIT_API_MODE must be fixture or live"
    end
  end
end
