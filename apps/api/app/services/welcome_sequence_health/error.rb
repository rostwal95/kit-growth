# frozen_string_literal: true

module WelcomeSequenceHealth
  class Error < StandardError
    attr_reader :code, :status

    def initialize(code, message, status: :unprocessable_content)
      @code = code
      @status = status
      super(message)
    end
  end
end
