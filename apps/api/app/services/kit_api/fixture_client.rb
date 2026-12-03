# frozen_string_literal: true

require "json"
require_relative "error"

module KitApi
  class FixtureClient
    RESOURCES = %w[forms subscribers broadcasts].freeze

    attr_reader :last_attempt_count

    def initialize(simulate: nil, max_attempts: 3)
      @simulate = simulate.to_s.presence
      @max_attempts = max_attempts
      @last_attempt_count = 0
    end

    def account
      payload = execute { fixtures.fetch("account").deep_dup }
      payload = { "malformed" => true } if @simulate == "malformed"
      ResponseSchema.validate_account!(payload)
    end

    RESOURCES.each do |resource|
      define_method("list_#{resource}") do |after: nil, before: nil, per_page: nil|
        page = execute do
          CursorPaginator.call(
            items: fixtures.fetch(resource).deep_dup,
            after: after,
            before: before,
            per_page: per_page
          )
        end
        payload = { resource => page.fetch(:items), "pagination" => page.fetch(:pagination).stringify_keys }
        payload = { "malformed" => true } if @simulate == "malformed"
        ResponseSchema.validate_collection!(resource: resource, payload: payload)
      end
    end

    private

    def execute
      policy = RetryPolicy.new(max_attempts: @max_attempts)
      result = policy.call do |attempt|
        simulate_failure!(attempt)
        yield
      end
      @last_attempt_count = policy.attempts
      result
    rescue Error
      @last_attempt_count = policy.attempts
      raise
    end

    def simulate_failure!(attempt)
      case @simulate
      when "401" then raise Unauthorized
      when "404" then raise NotFound
      when "429" then parse_rate_limit_response!
      when "429_once" then parse_rate_limit_response! if attempt == 1
      when "500" then raise ServerError
      when "500_twice" then raise ServerError if attempt <= 2
      when "timeout" then raise TimeoutError
      end
    end

    def parse_rate_limit_response!
      ResponseParser.call(status: 429, headers: { "content-type" => "text/plain" }, body: "Retry later")
    end

    def fixtures
      @fixtures ||= JSON.parse(Rails.root.join("config/kit_api/fixtures.json").read).freeze
    end
  end
end
