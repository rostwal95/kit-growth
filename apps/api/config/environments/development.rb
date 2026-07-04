# frozen_string_literal: true

require "active_support/core_ext/integer/time"

Rails.application.configure do
  config.enable_reloading = true
  config.eager_load = false

  config.consider_all_requests_local = true

  # Log to STDOUT for Docker
  config.logger = ActiveSupport::Logger.new($stdout)
  config.log_level = ENV.fetch("LOG_LEVEL", "debug")

  # If you call the API from other containers using "http://api:3001",
  # Rails will see the Host header as "api" and may block it unless allowed.
  config.hosts << "api"
  config.hosts << "web"
  config.hosts << "localhost"
  config.hosts << "127.0.0.1"

  # Do not dump schema after migrations in dev (optional)
  config.active_record.dump_schema_after_migration = false

  config.action_mailer.perform_deliveries = true
  config.action_mailer.raise_delivery_errors = true
  config.action_mailer.delivery_method = :smtp
  config.action_mailer.smtp_settings = {
    address: ENV.fetch("MAILER_SMTP_HOST", "localhost"),
    port: ENV.fetch("MAILER_SMTP_PORT", "1025").to_i
  }
end
