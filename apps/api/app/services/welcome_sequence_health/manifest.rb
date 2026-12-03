# frozen_string_literal: true

module WelcomeSequenceHealth
  module Manifest
    EventType = Data.define(:wire_type, :name, :resource)
    Workflow = Data.define(:key, :source, :sources, :destinations, :input_event, :output_event, :subject_resource,
      :fixture_version, :repair_version, :repair_fixture_ids, :allows_future_routing) do
      def content_id(connection_id, resource, vendor_id)
        Measurement::EventId.deterministic(source, connection_id, resource, vendor_id.to_s)
      end

      def pair_id(connection_id, input_id, output_id)
        Measurement::EventId.deterministic(source, connection_id, "pair", input_id.to_s, output_id.to_s)
      end

      def event_type(wire_type)
        [input_event, output_event].find { |event| event.wire_type == wire_type }
      end

      def order_based?
        subject_resource == "order"
      end
    end

    SOURCE = "kit_welcome_sequence_fixture"
    FORMS = [
      { id: "101", name: "Sunday Dispatch Signup" }.freeze,
      { id: "102", name: "Creator growth checklist" }.freeze
    ].freeze
    SEQUENCES = [
      { id: "201", name: "New reader welcome" }.freeze,
      { id: "202", name: "Creator growth course" }.freeze
    ].freeze
    FORM_EVENT = "kit_form_opt_in_observed"
    SEQUENCE_EVENT = "kit_sequence_enrollment_observed"
    WELCOME = Workflow.new(
      key: "welcome-sequence-health", source: SOURCE, sources: FORMS, destinations: SEQUENCES,
      input_event: EventType.new("subscriber.subscribed_to_form", FORM_EVENT, "form"),
      output_event: EventType.new("subscriber.added_to_sequence", SEQUENCE_EVENT, "sequence"),
      subject_resource: "subscriber", fixture_version: "welcome-sequence-v1", repair_version: "welcome-sequence-v2",
      repair_fixture_ids: %w[welcome-recovery welcome-exhausted].freeze, allows_future_routing: true
    )
    PURCHASE = Workflow.new(
      key: "purchase-to-tag-health", source: "kit_purchase_to_tag_fixture",
      sources: [{ id: "401", name: "Sunday Dispatch Course" }.freeze, { id: "402", name: "Field Notes Workshop" }.freeze].freeze,
      destinations: [{ id: "301", name: "Course buyer" }.freeze, { id: "302", name: "Workshop buyer" }.freeze].freeze,
      input_event: EventType.new("purchase.created", "kit_purchase_observed", "product"),
      output_event: EventType.new("subscriber.tag_added", "kit_purchase_tag_observed", "tag"),
      subject_resource: "order", fixture_version: "purchase-to-tag-v1", repair_version: "purchase-to-tag-v2",
      repair_fixture_ids: %w[tag-handoff].freeze, allows_future_routing: false
    )
    WORKFLOWS = [WELCOME, PURCHASE].index_by(&:key).freeze

    def self.content_id(connection_id, resource, vendor_id)
      WELCOME.content_id(connection_id, resource, vendor_id)
    end

    def self.pair_id(connection_id, form_id, sequence_id)
      WELCOME.pair_id(connection_id, form_id, sequence_id)
    end
  end
end
