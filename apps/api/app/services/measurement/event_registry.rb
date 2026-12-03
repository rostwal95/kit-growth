# frozen_string_literal: true

module Measurement
  class EventRegistry
    CURRENT_SCHEMA_VERSION = 1

    DEFINITIONS = {
      "workspace_created" => { internal: true },
      "creator_signed_up" => {},
      "creator_profile_completed" => {},
      "creator_became_at_risk" => { internal: true },
      "creator_reactivated" => { internal: true },
      "capture_created" => {},
      "capture_published" => { internal: true },
      "subscriber_created" => {},
      "broadcast_created" => {},
      "broadcast_send_started" => { internal: true },
      "broadcast_sent" => { internal: true },
      "broadcast_opened" => { internal: true },
      "broadcast_clicked" => { internal: true },
      "sequence_created" => {},
      "kit_form_opt_in_observed" => { internal: true, required_context: %i[subject_id content_id] },
      "kit_sequence_enrollment_observed" => { internal: true, required_context: %i[subject_id content_id] },
      "kit_purchase_observed" => { internal: true, required_context: %i[subject_id content_id] },
      "kit_purchase_tag_observed" => { internal: true, required_context: %i[subject_id content_id] },
      "purchase_created" => {},
      "billing_plan_viewed" => { internal: true },
      "billing_upgrade_started" => { internal: true },
      "billing_upgrade_completed" => { internal: true },
      "experiment_assigned" => { internal: true, required_context: %i[experiment_id variant_id subject_id] },
      "experiment_exposed" => { internal: true, required_context: %i[experiment_id variant_id subject_id] },
      # Existing prototype events remain valid while producers migrate to the canonical names.
      "email_open" => { internal: true },
      "email_click" => { internal: true },
      "email_bounce" => { internal: true },
      "email_complaint" => { internal: true },
      "profile_view" => { internal: true },
      "profile_subscribe" => { internal: true },
      "unsubscribe" => { internal: true },
      "email_unsubscribe" => { internal: true },
      "unsubscribed" => { internal: true }
    }.freeze

    class << self
      def names
        DEFINITIONS.keys.freeze
      end

      def definition(event_name)
        DEFINITIONS[event_name.to_s]
      end

      def internal?(event_name)
        definition(event_name)&.fetch(:internal, false) == true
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
