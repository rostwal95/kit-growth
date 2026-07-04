# frozen_string_literal: true

require_relative "boot"

require "rails/all"

# Require the gems listed in Gemfile, including any gems
# you've limited to :test, :development, or :production.
Bundler.require(*Rails.groups)
require "sidekiq/rails"

module Api
  class Application < Rails::Application
    # Initialize configuration defaults for originally generated Rails version.
    config.load_defaults 8.1

    # API-only (no views, helpers, assets, etc.)
    config.api_only = true

    # Background jobs via Sidekiq
    config.active_job.queue_adapter = :sidekiq

    config.time_zone = "UTC"
  end
end
