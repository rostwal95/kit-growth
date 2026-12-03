# frozen_string_literal: true

require "uri"

module Captures
  module ThankYouDestination
    def self.call(capture)
      return unless capture

      origin = web_origin
      return unless origin

      settings = PublicSettings.call(capture.settings)
      if capture.is_a?(LandingPage) && settings.dig("general", "successAction") == "redirect_thank_you" &&
          settings.dig("editor", "thankYouBlocks").present?
        origin.path = capture.public_url
        origin.query = "view=thank-you"
        return origin.to_s
      end

      incentive = IncentiveEmail.configuration(capture)
      configured = incentive["redirectUrl"] if incentive&.dig("redirectType") == "url"
      return unless configured.is_a?(String)

      origin.path = ""
      path = configured.strip.delete_prefix(origin.to_s)
      return unless path.start_with?("/p/")

      match = LandingPage::PUBLIC_ID.match(path.delete_prefix("/p/"))
      target = LandingPage.published.find_by(id: match[1], workspace_id: capture.workspace_id) if match
      return unless target

      origin.path = target.public_url
      origin.to_s
    end

    def self.web_origin
      configured = ENV["PUBLIC_WEB_ORIGIN"].presence
      configured ||= "http://localhost:3000" unless Rails.env.production?
      origin = URI.parse(configured.to_s)
      trusted_scheme = Rails.env.production? ? origin.is_a?(URI::HTTPS) : origin.is_a?(URI::HTTP)
      origin if trusted_scheme && origin.host.present? && origin.userinfo.nil? &&
        origin.path.in?(["", "/"]) && origin.query.nil? && origin.fragment.nil?
    rescue URI::InvalidURIError
      nil
    end
    private_class_method :web_origin
  end
end
