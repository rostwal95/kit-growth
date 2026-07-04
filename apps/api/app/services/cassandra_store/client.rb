# frozen_string_literal: true

require "cassandra"

module CassandraStore
  class Client
    class << self
      def session
        @session ||= connect
      end

      def connect
        host = Rails.application.config.x.cassandra.host
        port = Rails.application.config.x.cassandra.port
        keyspace = Rails.application.config.x.cassandra.keyspace

        cluster = Cassandra.cluster(hosts: [host], port: port)
        cluster.connect(keyspace)
      end
    end
  end
end
