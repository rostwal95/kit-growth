# frozen_string_literal: true

class HealthController < ApplicationController
  def show
    checks = {
      postgres: check_postgres,
      redis: check_redis,
      cassandra: check_cassandra
    }

    status = checks.values.all? { |c| c[:ok] } ? "ok" : "degraded"

    render json: {
      status: status,
      services: checks,
      time_utc: Time.now.utc.iso8601
    }
  end

  private

  def check_postgres
    ActiveRecord::Base.connection.execute("SELECT 1")
    { ok: true }
  rescue StandardError => e
    { ok: false, error: e.class.name, message: e.message }
  end

  def check_redis
    # Sidekiq uses redis-client under the hood. This reuses Sidekiq's config.
    pong = Sidekiq.redis { |conn| conn.call("PING") }
    { ok: pong.to_s.upcase == "PONG" }
  rescue StandardError => e
    { ok: false, error: e.class.name, message: e.message }
  end

  def check_cassandra
    session = CassandraStore::Client.session
    row = session.execute("SELECT release_version FROM system.local").first
    { ok: true, release_version: row&.fetch("release_version", nil) }
  rescue StandardError => e
    { ok: false, error: e.class.name, message: e.message }
  end
end
