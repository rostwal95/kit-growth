# frozen_string_literal: true

Rails.application.configure do
  config.enable_reloading = false
  config.eager_load = false
  config.consider_all_requests_local = true

  config.logger = ActiveSupport::Logger.new($stdout)
  config.log_level = ENV.fetch("LOG_LEVEL", "warn")

  config.active_record.dump_schema_after_migration = false

  config.action_mailer.delivery_method = :test
  config.active_job.queue_adapter = :test
end
