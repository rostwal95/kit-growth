# frozen_string_literal: true

require "digest"
require "json"

module Measurement
  class EventEnvelope
    UUID_PATTERN = /\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/i

    ATTRIBUTES = %i[
      event_id event_name schema_version workspace_id actor_type actor_id subject_type subject_id source subscriber_id
      content_type content_id experiment_id variant_id occurred_at properties
    ].freeze

    attr_reader(*ATTRIBUTES)

    def self.build!(event_id:, event_name: nil, event_type: nil, schema_version: 1, workspace_id:, occurred_at:,
      properties: {}, source: "api", actor_type: nil, actor_id: nil, subject_type: nil, subject_id: nil,
      subscriber_id: nil, content_type: nil, content_id: nil, experiment_id: nil, variant_id: nil, **)
      new(
        event_id: event_id,
        event_name: event_name || event_type,
        schema_version: schema_version,
        workspace_id: workspace_id,
        actor_type: actor_type,
        actor_id: actor_id,
        subject_type: subject_type,
        subject_id: subject_id,
        source: source,
        subscriber_id: subscriber_id,
        content_type: content_type,
        content_id: content_id,
        experiment_id: experiment_id,
        variant_id: variant_id,
        occurred_at: occurred_at,
        properties: properties
      ).tap(&:validate!)
    end

    def self.from_record(record)
      build!(
        event_id: record.id,
        event_name: record.event_type,
        schema_version: record.schema_version,
        workspace_id: record.workspace_id,
        actor_type: record.actor_type,
        actor_id: record.actor_id,
        subject_type: record.subject_type,
        subject_id: record.subject_id,
        source: record.source,
        subscriber_id: record.subscriber_id,
        content_type: record.content_type,
        content_id: record.content_id,
        experiment_id: record.experiment_id,
        variant_id: record.variant_id,
        occurred_at: record.occurred_at,
        properties: record.properties
      )
    end

    def initialize(**attributes)
      ATTRIBUTES.each { |attribute| instance_variable_set("@#{attribute}", attributes[attribute]) }
      @schema_version = integer_schema_version
      @occurred_at = normalized_time
      @properties = normalized_properties
      @source = source.to_s.presence || "api"
      @event_name = event_name.to_s
    end

    def validate!
      validate_uuid!(:event_id, event_id)
      validate_uuid!(:workspace_id, workspace_id)
      %i[actor_id subject_id subscriber_id content_id experiment_id variant_id].each do |attribute|
        value = public_send(attribute)
        validate_uuid!(attribute, value) if value.present?
      end

      EventRegistry.validate!(event_name: event_name, schema_version: schema_version, context: to_h)
      self
    end

    def day
      occurred_at.to_date
    end

    def to_h
      ATTRIBUTES.to_h { |attribute| [attribute, public_send(attribute)] }
    end

    def fingerprint
      Digest::SHA256.hexdigest(JSON.generate(canonicalize(fingerprint_attributes)))
    end

    private

    def integer_schema_version
      Integer(schema_version)
    rescue ArgumentError, TypeError
      schema_version
    end

    def normalized_time
      return occurred_at.utc if occurred_at.respond_to?(:utc)

      Time.iso8601(occurred_at.to_s).utc
    rescue ArgumentError
      raise InvalidEvent.new(
        code: "invalid_occurred_at",
        message: "occurred_at must be an ISO 8601 timestamp",
        details: { occurred_at: occurred_at }
      )
    end

    def normalized_properties
      value = properties || {}
      unless value.respond_to?(:to_h)
        raise InvalidEvent.new(code: "invalid_properties", message: "properties must be an object")
      end

      value.to_h.deep_stringify_keys
    end

    def validate_uuid!(attribute, value)
      return if value.to_s.match?(UUID_PATTERN)

      raise InvalidEvent.new(
        code: "invalid_uuid",
        message: "#{attribute} must be a UUID",
        details: { attribute: attribute, value: value }
      )
    end

    def fingerprint_attributes
      to_h.merge(occurred_at: occurred_at.iso8601(6))
    end

    def canonicalize(value)
      case value
      when Hash
        value.stringify_keys.sort.to_h.transform_values { |entry| canonicalize(entry) }
      when Array
        value.map { |entry| canonicalize(entry) }
      else
        value
      end
    end
  end
end
