# frozen_string_literal: true

module Measurement
  class InvalidEvent < StandardError
    attr_reader :code, :details

    def initialize(code:, message:, details: {})
      @code = code
      @details = details
      super(message)
    end
  end
end
