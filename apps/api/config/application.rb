# frozen_string_literal: true

require_relative "boot"

require "rails/all"

# Require the gems listed in Gemfile, including any gems
# you've limited to :test, :development, or :production.
Bundler.require(*Rails.groups)
require "sidekiq/rails"
require_relative "../lib/trusted_proxy_headers"

module Api
  class Application < Rails::Application
    # Initialize configuration defaults for originally generated Rails version.
    config.load_defaults 8.1

    # API-only (no views, helpers, assets, etc.)
    config.api_only = true

    # Use the ImageMagick tools supplied by the Ruby image.
    config.active_storage.variant_processor = :mini_magick

    # Background jobs via Sidekiq
    config.active_job.queue_adapter = :sidekiq
    trusted_proxies = TrustedProxyHeaders.parse(ENV["TRUSTED_PROXY_CIDRS"])
    config.action_dispatch.trusted_proxies = trusted_proxies
    config.middleware.insert_before ActionDispatch::RemoteIp, TrustedProxyHeaders, trusted_proxies

    config.time_zone = "UTC"
  end
end
