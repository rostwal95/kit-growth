# frozen_string_literal: true

module EventStore
  class IdempotencyConflict < StandardError
    attr_reader :event_id

    def initialize(event_id)
      @event_id = event_id
      super("event_id has already been used for a different event")
    end
  end
end
