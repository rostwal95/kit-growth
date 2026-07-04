# frozen_string_literal: true

module Measurement
  class EventRegistry
    CURRENT_SCHEMA_VERSION = 1

    DEFINITIONS = {
      "workspace_created" => {},
      "creator_signed_up" => {},
      "creator_profile_completed" => {},
      "creator_became_at_risk" => {},
      "creator_reactivated" => {},
      "capture_created" => {},
      "capture_published" => {},
      "subscriber_created" => {},
      "broadcast_created" => {},
      "broadcast_send_started" => {},
      "broadcast_sent" => {},
      "broadcast_opened" => {},
      "broadcast_clicked" => {},
      "sequence_created" => {},
      "purchase_created" => {},
      "billing_plan_viewed" => {},
      "billing_upgrade_started" => {},
      "billing_upgrade_completed" => {},
      "experiment_assigned" => { required_context: %i[experiment_id variant_id subject_id] },
      "experiment_exposed" => { required_context: %i[experiment_id variant_id subject_id] },
      # Existing prototype events remain valid while producers migrate to the canonical names.
      "email_open" => {},
      "email_click" => {},
      "profile_view" => {},
      "profile_subscribe" => {},
      "unsubscribe" => {},
      "email_unsubscribe" => {},
      "unsubscribed" => {}
    }.freeze

    class << self
      def names
        DEFINITIONS.keys.freeze
      end

      def definition(event_name)
        DEFINITIONS[event_name.to_s]
      end

      def validate!(event_name:, schema_version:, context: {})
        definition = definition(event_name)
        unless definition
          raise InvalidEvent.new(
            code: "unknown_event",
            message: "Event name is not registered",
            details: { event_name: event_name }
          )
        end

        version = Integer(schema_version)
        unless version == CURRENT_SCHEMA_VERSION
          raise InvalidEvent.new(
            code: "unsupported_schema_version",
            message: "Event schema version is not supported",
            details: { schema_version: version, supported: [CURRENT_SCHEMA_VERSION] }
          )
        end

        missing = Array(definition[:required_context]).reject { |key| context[key].present? }
        return true if missing.empty?

        raise InvalidEvent.new(
          code: "missing_event_context",
          message: "Event is missing required context",
          details: { event_name: event_name, missing: missing }
        )
      rescue ArgumentError, TypeError
        raise InvalidEvent.new(
          code: "invalid_schema_version",
          message: "Event schema version must be an integer",
          details: { schema_version: schema_version }
        )
      end
    end
  end
end
