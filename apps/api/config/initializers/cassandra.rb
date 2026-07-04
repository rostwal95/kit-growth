# frozen_string_literal: true

# Cassandra connection settings (used by app/services/cassandra_store/*)
Rails.application.config.x.cassandra = ActiveSupport::OrderedOptions.new
Rails.application.config.x.cassandra.host = ENV.fetch("CASSANDRA_HOST", "cassandra")
Rails.application.config.x.cassandra.port = ENV.fetch("CASSANDRA_PORT", "9042").to_i
Rails.application.config.x.cassandra.keyspace = ENV.fetch("CASSANDRA_KEYSPACE", "app")
