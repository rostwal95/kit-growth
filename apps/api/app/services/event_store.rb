# frozen_string_literal: true

module EventStore
  class << self
    def write_event(**kwargs)
      adapter.write_event(**kwargs)
    end

    def fetch_events(**kwargs)
      adapter.fetch_events(**kwargs)
    end

    def adapter
      return CassandraStore::EventsRepository if ENV.fetch("EVENT_STORE", "postgres") == "cassandra"

      PostgresStore::EventsRepository
    end

    def certified_for_experiments?
      adapter == PostgresStore::EventsRepository
    end
  end
end
