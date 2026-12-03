# frozen_string_literal: true

require "digest"

module WelcomeSequenceHealth
  class FixtureDelivery
    VERSION = Manifest::WELCOME.fixture_version

    def initialize(receipt, workflow: Manifest::WELCOME)
      @receipt = receipt
      @workflow = workflow
    end

    def self.digest(version, bodies, plan = nil)
      if Manifest::WORKFLOWS.values.any? { |workflow| version == workflow.repair_version }
        return ReviewRecord.digest("version" => version, "bodies" => bodies, "lookup" => plan)
      end

      Digest::SHA256.hexdigest(JSON.generate([version, bodies]))
    end

    def bodies
      inputs, outputs = @receipt.kind == "baseline" ? baseline_events : sample_events
      # The acknowledgement arrives first to exercise out-of-order delivery.
      [[@workflow.output_event, outputs], [@workflow.input_event, inputs]].filter_map do |type, events|
        next if events.empty?

        JSON.generate(delivery_id: numeric_id(type.wire_type), events: events)
      end
    end

    def resolve_repair
      plan = @receipt.fixture_plan
      fixture_id = @receipt.repair_fixture_id
      unless @receipt.kind == "repair" && @receipt.parent_receipt_id && @workflow.repair_fixture_ids.include?(fixture_id) &&
          plan.fetch("id") == fixture_id
        raise Error.new("fixture_integrity_mismatch", "The saved lookup scenario did not match its receipt")
      end

      response = KitApi::FixtureReplay.call(scenario: plan)
      body = response.delete(:body)
      input_body = @receipt.fixture_bodies.sole
      result = lookup_result(response.fetch(:status), body, plan)
      resolved = [input_body]
      if result == "recovered"
        elapsed = @workflow.order_based? ? response.fetch(:steps).last.fetch(:elapsed_seconds).seconds : 10.minutes
        resolved.unshift(repair_acknowledgement(input_body, elapsed))
      end
      [resolved, response.merge(fixture_id: fixture_id, result: result)]
    end

    private

    def lookup_result(status, body, plan)
      return "rate_limit_exhausted" if status == 429

      # Verify the fixed provider identities before mapping the response
      # to the order or subscriber and selected destination in this repair.
      expected = plan.dig("expected", "body")
      return "invalid_response" unless status == 200 && expected.is_a?(Hash) && body == expected
      return "invalid_response" unless body.dig("subscriber", "id").is_a?(Integer)
      return "invalid_response" if @workflow.order_based? && !body.dig("tag", "id").is_a?(Integer)

      "recovered"
    end

    def repair_acknowledgement(input_body, elapsed)
      input = JSON.parse(input_body).fetch("events").sole
      occurred_at = Time.iso8601(input.fetch("created")) + elapsed
      input_receipt_id = @receipt.parent_receipt_id
      output = @workflow.output_event
      acknowledgement = event(output, "sample", occurred_at, receipt_id: input_receipt_id)
      acknowledgement.fetch(:data).merge!(input.fetch("data").slice("subscriber", @workflow.subject_resource))

      JSON.generate(delivery_id: numeric_id(output.wire_type, receipt_id: input_receipt_id), events: [acknowledgement])
    end

    def baseline_events
      mature_at = @receipt.received_at - 48.hours
      pending_at = @receipt.received_at - 4.hours
      opt_ins = [
        event(@workflow.input_event, "first", mature_at),
        event(@workflow.input_event, "second", mature_at),
        event(@workflow.input_event, "recent", pending_at)
      ]
      [opt_ins, [event(@workflow.output_event, "first", mature_at + 20.minutes)]]
    end

    def sample_events
      opt_in_at = @receipt.received_at - 26.hours
      follows_routing = @workflow.allows_future_routing && @receipt.simulation_approved?
      enrollments = follows_routing ? [event(@workflow.output_event, "sample", opt_in_at + 10.minutes)] : []
      [[event(@workflow.input_event, "sample", opt_in_at)], enrollments]
    end

    def event(type, subject, occurred_at, receipt_id: @receipt.id)
      resource_id = type == @workflow.input_event ? @receipt.form_id : @receipt.sequence_id
      buyer_id = @workflow.order_based? ? numeric_id("buyer", receipt_id: @receipt.connection_id) : numeric_id(subject, receipt_id:)
      data = {
        "subscriber" => { id: buyer_id, state: "active" },
        type.resource => { id: Integer(resource_id) }
      }
      data["order"] = { id: numeric_id("order:#{subject}", receipt_id:) } if @workflow.order_based?
      {
        id: Measurement::EventId.deterministic(@workflow.source, receipt_id, type.wire_type, subject),
        type: type.wire_type,
        created: occurred_at.utc.iso8601(6),
        data: data
      }
    end

    def numeric_id(part, receipt_id: @receipt.id)
      Digest::SHA256.hexdigest("#{receipt_id}:#{part}")[0, 12].to_i(16) + 1
    end
  end
end
