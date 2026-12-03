# frozen_string_literal: true

require "concurrent/timer_task"

redis_url = ENV.fetch("REDIS_URL", "redis://127.0.0.1:6379/0")

Sidekiq.configure_server do |config|
  config.redis = { url: redis_url }
  # The poller stays independent of Redis so failed enqueues can be recovered
  # when the queue returns. Dispatch leases let multiple workers scan safely.
  recovery = Concurrent::TimerTask.new(execution_interval: 5, run_now: true) do
    Rails.application.executor.wrap { RecoverPendingJobsJob.perform_now }
  end
  recovery.add_observer { |_time, _result, error| Rails.error.report(error) if error }
  config.on(:startup) { recovery.execute }
  config.on(:quiet) { recovery.shutdown }
  config.on(:shutdown) { recovery.shutdown }
end

Sidekiq.configure_client do |config|
  config.redis = { url: redis_url }
end
