# frozen_string_literal: true

max_threads_count = ENV.fetch("RAILS_MAX_THREADS", 5).to_i
min_threads_count = ENV.fetch("RAILS_MIN_THREADS", max_threads_count).to_i
threads min_threads_count, max_threads_count

port ENV.fetch("PORT", 3001)
environment ENV.fetch("RAILS_ENV", "development")

pidfile ENV.fetch("PIDFILE", "tmp/pids/server.pid")

# Workers are 0 by default for local dev / docker
workers ENV.fetch("WEB_CONCURRENCY", 0).to_i

preload_app! if ENV.fetch("WEB_CONCURRENCY", 0).to_i > 0

plugin :tmp_restart
