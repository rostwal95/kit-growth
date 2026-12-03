# frozen_string_literal: true

module KitApi
  class FixtureReplay
    def self.call(scenario:, policy_class: RetryPolicy, parser_class: ResponseParser)
      delays = []
      steps = []
      responses = scenario.fetch("responses")
      timed = responses.any? { |response| response.key?("available_after_seconds") }
      policy = policy_class.new(max_attempts: scenario.fetch("max_attempts"), sleeper: ->(delay) { delays << delay })
      status = nil
      body = begin
        policy.call do |attempt|
          elapsed = delays.sum
          response = if timed
            responses.reverse_each.find { |stage| stage.fetch("available_after_seconds", 0) <= elapsed }
          else
            responses.fetch(attempt - 1, responses.last)
          end
          status = response.fetch("status")
          steps << { attempt: attempt, elapsed_seconds: elapsed, status: status }
          parser_class.call(status: status, headers: response.fetch("headers"), body: response.fetch("body"))
        end
      rescue Error => error
        status = error.status
        nil
      end

      { body: body, status: status, attempts: policy.attempts, retry_delays_seconds: delays, steps: steps }
    end
  end
end
