# frozen_string_literal: true

module WelcomeSequenceHealth
  class DeliveryIngest
    MAX_EVENTS = 100
    MAX_BYTES = 512.kilobytes

    def initialize(workspace_id:, connection_id:, form_id:, sequence_id:, workflow: Manifest::WELCOME)
      @workspace_id = workspace_id
      @connection_id = connection_id
      @workflow = workflow
      @resource_ids = { workflow.input_event.resource => form_id.to_s, workflow.output_event.resource => sequence_id.to_s }
      @pair_id = workflow.pair_id(connection_id, form_id, sequence_id)
    end

    def call(raw_body, signature)
      invalid_delivery! if raw_body.bytesize > MAX_BYTES
      unless Signature.valid?(raw_body, signature, connection_id: @connection_id)
        raise Error.new("invalid_signature", "The fixture signature could not be verified")
      end

      envelopes = parse_envelopes(raw_body)
      duplicates = Event.transaction do
        envelopes.count { |envelope| duplicate?(envelope) }
      end
      { event_count: envelopes.length, duplicate_count: duplicates }
    end

    private

    def duplicate?(envelope)
      !EventStore.write_event(**envelope.to_h).fetch(:inserted)
    rescue EventStore::IdempotencyConflict
      # A provider redelivery can arrive after the other half of the monitored
      # pair changes. Keep the first observation's attribution and still check
      # all provider fields against the stored fingerprint.
      original = Event.find_by(id: envelope.event_id, workspace_id: @workspace_id, source: @workflow.source)
      first_pair = original&.properties&.fetch("monitored_pair_id", nil)
      raise if first_pair.blank? || first_pair == @pair_id

      properties = envelope.properties.merge("monitored_pair_id" => first_pair)
      !EventStore.write_event(**envelope.to_h.merge(properties: properties)).fetch(:inserted)
    end

    def parse_envelopes(raw_body)
      body = JSON.parse(raw_body)
      invalid_delivery! unless body.is_a?(Hash) && positive_integer?(body["delivery_id"])

      events = body["events"]
      invalid_delivery! unless events.is_a?(Array) && events.length.between?(1, MAX_EVENTS)
      invalid_delivery! unless events.all? { |event| event.is_a?(Hash) } && events.pluck("type").uniq.one?

      events.map { |event| normalize(event) }
    rescue JSON::ParserError, Measurement::InvalidEvent, TypeError
      invalid_delivery!
    end

    def normalize(event)
      type = event["type"]
      mapping = @workflow.event_type(type)
      vendor_id = event["id"]
      valid_id = vendor_id.is_a?(String) && vendor_id.match?(Measurement::EventEnvelope::UUID_PATTERN)
      invalid_delivery! unless mapping && valid_id

      resource = mapping.resource
      subscriber_id = event.dig("data", "subscriber", "id")
      subject_id = event.dig("data", @workflow.subject_resource, "id")
      resource_id = event.dig("data", resource, "id")
      invalid_delivery! unless positive_integer?(subscriber_id) && positive_integer?(subject_id) && positive_integer?(resource_id)
      invalid_delivery! unless resource_id.to_s == @resource_ids.fetch(resource)

      Measurement::EventEnvelope.build!(
        event_id: Measurement::EventId.deterministic(@workflow.source, @connection_id, vendor_id.downcase),
        workspace_id: @workspace_id,
        event_name: mapping.name,
        occurred_at: event["created"],
        source: @workflow.source,
        subject_type: "kit_#{@workflow.subject_resource}",
        subject_id: Measurement::EventId.deterministic(@workflow.source, @connection_id, @workflow.subject_resource, subject_id),
        content_type: "kit_#{resource}",
        content_id: @workflow.content_id(@connection_id, resource, resource_id),
        properties: { monitored_pair_id: @pair_id, provider_event_id: vendor_id.downcase }
      )
    end

    def positive_integer?(value)
      value.is_a?(Integer) && value.positive?
    end

    def invalid_delivery!
      raise Error.new("invalid_delivery", "The fixture event payload was rejected")
    end
  end
end
