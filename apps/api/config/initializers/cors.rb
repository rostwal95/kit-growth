# frozen_string_literal: true

# Allow the Next.js dev server to call the Rails API directly.
# Configure allowed origins via CORS_ORIGINS (comma-separated).
Rails.application.config.middleware.insert_before 0, Rack::Cors do
  allow do
    allowed_origins = ENV.fetch("CORS_ORIGINS", "http://localhost:3000")
      .split(",")
      .map(&:strip)
      .reject(&:empty?)

    origins(*allowed_origins)

    resource "*",
      headers: :any,
      methods: %i[get post put patch delete options head],
      max_age: 600
  end
end
