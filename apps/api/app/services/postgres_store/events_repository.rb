# frozen_string_literal: true

module PostgresStore
  class EventsRepository
    class << self
      def write_event(**attributes)
        envelope = Measurement::EventEnvelope.build!(**attributes)
        existing = Event.find_by(id: envelope.event_id)
        return duplicate_result(existing, envelope) if existing

        insert = Event.insert_all([event_attributes(envelope)], unique_by: :id, returning: %w[id])
        event = Event.find(envelope.event_id)
        return duplicate_result(event, envelope) if insert.rows.empty?

        serialize(event).merge(inserted: true)
      end

      def fetch_events(day:, workspace_id:, limit: 50, subscriber_id: nil, content_type: nil, content_id: nil, event_type: nil)
        scope = Event.where(workspace_id: workspace_id, day: day)
        scope = scope.where(subscriber_id: subscriber_id) if subscriber_id.present?
        scope = scope.where(content_type: content_type) if content_type.present?
        scope = scope.where(content_id: content_id) if content_id.present?
        scope = scope.where(event_type: event_type) if event_type.present?
        scope.order(occurred_at: :desc).limit(limit).map { |event| serialize(event) }
      end

      private

      def event_attributes(envelope)
        {
          id: envelope.event_id,
          workspace_id: envelope.workspace_id,
          day: envelope.day,
          occurred_at: envelope.occurred_at,
          event_type: envelope.event_name,
          schema_version: envelope.schema_version,
          source: envelope.source,
          actor_type: envelope.actor_type,
          actor_id: envelope.actor_id,
          subject_type: envelope.subject_type,
          subject_id: envelope.subject_id,
          subscriber_id: envelope.subscriber_id,
          content_type: envelope.content_type,
          content_id: envelope.content_id,
          experiment_id: envelope.experiment_id,
          variant_id: envelope.variant_id,
          properties: envelope.properties
        }
      end

      def duplicate_result(event, envelope)
        stored_envelope = Measurement::EventEnvelope.from_record(event)
        raise EventStore::IdempotencyConflict, envelope.event_id unless stored_envelope.fingerprint == envelope.fingerprint

        serialize(event).merge(inserted: false)
      end

      def serialize(event)
        {
          id: event.id,
          event_id: event.id,
          workspace_id: event.workspace_id,
          day: event.day.iso8601,
          occurred_at: event.occurred_at&.utc&.iso8601,
          event_name: event.event_type,
          event_type: event.event_type,
          schema_version: event.schema_version,
          source: event.source,
          actor_type: event.actor_type,
          actor_id: event.actor_id,
          subject_type: event.subject_type,
          subject_id: event.subject_id,
          subscriber_id: event.subscriber_id,
          content_type: event.content_type,
          content_id: event.content_id,
          experiment_id: event.experiment_id,
          variant_id: event.variant_id,
          properties: event.properties || {}
        }
      end
    end
  end
end
