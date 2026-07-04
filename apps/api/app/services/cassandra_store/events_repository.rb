# frozen_string_literal: true

require "json"

module CassandraStore
  class EventsRepository
    RESERVE_CQL = <<~CQL
      INSERT INTO event_envelopes_by_id (workspace_id, event_id, fingerprint)
      VALUES (?, ?, ?)
      IF NOT EXISTS
    CQL

    INSERT_CQL = <<~CQL
      INSERT INTO events_v2_by_day (
        day, workspace_id, occurred_at, event_id, event_name, schema_version, source,
        actor_type, actor_id, subject_type, subject_id, subscriber_id, content_type,
        content_id, experiment_id, variant_id, properties
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    CQL

    SELECT_COLUMNS = <<~CQL.squish
      day, workspace_id, occurred_at, event_id, event_name, schema_version, source,
      actor_type, actor_id, subject_type, subject_id, subscriber_id, content_type,
      content_id, experiment_id, variant_id, properties
    CQL

    class << self
      def write_event(**attributes)
        envelope = Measurement::EventEnvelope.build!(**attributes)
        session = Client.session

        @reserve_stmt ||= session.prepare(RESERVE_CQL)
        @insert_stmt ||= session.prepare(INSERT_CQL)

        reservation = session.execute(
          @reserve_stmt,
          arguments: [
            Cassandra::Uuid.new(envelope.workspace_id),
            Cassandra::Uuid.new(envelope.event_id),
            envelope.fingerprint
          ]
        )
        reservation_row = reservation.first
        applied = reservation_row ? reservation_row.fetch("[applied]", true) : true
        if !applied && reservation_row["fingerprint"] != envelope.fingerprint
          raise EventStore::IdempotencyConflict, envelope.event_id
        end

        session.execute(
          @insert_stmt,
          arguments: [
            envelope.day,
            Cassandra::Uuid.new(envelope.workspace_id),
            envelope.occurred_at,
            Cassandra::Uuid.new(envelope.event_id),
            envelope.event_name,
            envelope.schema_version,
            envelope.source,
            envelope.actor_type,
            cassandra_uuid(envelope.actor_id),
            envelope.subject_type,
            cassandra_uuid(envelope.subject_id),
            cassandra_uuid(envelope.subscriber_id),
            envelope.content_type,
            cassandra_uuid(envelope.content_id),
            cassandra_uuid(envelope.experiment_id),
            cassandra_uuid(envelope.variant_id),
            JSON.generate(envelope.properties)
          ]
        )

        {
          day: envelope.day.iso8601,
          workspace_id: envelope.workspace_id,
          occurred_at: envelope.occurred_at.iso8601,
          event_id: envelope.event_id,
          event_name: envelope.event_name,
          event_type: envelope.event_name,
          schema_version: envelope.schema_version,
          source: envelope.source,
          actor_type: envelope.actor_type,
          actor_id: envelope.actor_id,
          subject_type: envelope.subject_type,
          subject_id: envelope.subject_id,
          properties: envelope.properties,
          subscriber_id: envelope.subscriber_id,
          content_type: envelope.content_type,
          content_id: envelope.content_id,
          experiment_id: envelope.experiment_id,
          variant_id: envelope.variant_id,
          inserted: applied
        }
      end

      def fetch_events(day:, workspace_id:, limit: 50, subscriber_id: nil, content_type: nil, content_id: nil, event_type: nil)
        session = Client.session

        filters = {
          subscriber_id: subscriber_id,
          content_type: content_type,
          content_id: content_id,
          event_name: event_type
        }.compact
        statement = select_statement(session, filters.keys)
        arguments = [day, Cassandra::Uuid.new(workspace_id)]
        filters.each do |name, value|
          arguments << if name.in?(%i[subscriber_id content_id])
            Cassandra::Uuid.new(value)
          else
            value.to_s
          end
        end
        arguments << limit.to_i

        rows = session.execute(
          statement,
          arguments: arguments
        )

        events = rows.map do |row|
          {
            day: row["day"].to_s,
            workspace_id: row["workspace_id"].to_s,
            occurred_at: row["occurred_at"]&.utc&.iso8601,
            event_id: row["event_id"].to_s,
            event_name: row["event_name"],
            event_type: row["event_name"],
            schema_version: row["schema_version"],
            source: row["source"],
            actor_type: row["actor_type"],
            actor_id: uuid_string(row["actor_id"]),
            subject_type: row["subject_type"],
            subject_id: uuid_string(row["subject_id"]),
            subscriber_id: uuid_string(row["subscriber_id"]),
            content_type: row["content_type"],
            content_id: uuid_string(row["content_id"]),
            experiment_id: uuid_string(row["experiment_id"]),
            variant_id: uuid_string(row["variant_id"]),
            properties: parse_json(row["properties"])
          }
        end
        events
      end

      private

      def parse_json(raw)
        return {} if raw.nil? || raw == ""
        JSON.parse(raw)
      rescue JSON::ParserError
        { "_raw" => raw }
      end

      def cassandra_uuid(value)
        Cassandra::Uuid.new(value) if value.present?
      end

      def uuid_string(value)
        value&.to_s
      end

      def select_statement(session, filter_names)
        @select_statements ||= {}
        @select_statements[filter_names] ||= begin
          filters = filter_names.map { |name| "#{name} = ?" }
          cql = <<~CQL
            SELECT #{SELECT_COLUMNS}
            FROM events_v2_by_day
            WHERE day = ? AND workspace_id = ?
            #{filters.map { |filter| "AND #{filter}" }.join("\n")}
            ORDER BY occurred_at DESC
            LIMIT ?
            ALLOW FILTERING
          CQL
          session.prepare(cql)
        end
      end
    end
  end
end
