# frozen_string_literal: true

module Captures
  class IncentiveEmail
    TAGS = %w[a b blockquote br div em i li ol p s span strike strong u ul].freeze
    ATTRIBUTES = %w[align href].freeze
    TEXT_ALIGNMENT = /\A\s*text-align:\s*(left|center|right|justify)\s*;?\s*\z/i

    class EmailScrubber < Rails::HTML::PermitScrubber
      def initialize
        super
        self.tags = TAGS
        self.attributes = ATTRIBUTES
      end

      def scrub(node)
        if node.element? && (alignment = node["style"].to_s[TEXT_ALIGNMENT, 1])
          node["align"] = alignment.downcase
        end
        super
      end
    end

    def self.sanitize_settings(settings)
      return settings unless settings.is_a?(Hash)

      incentive = settings["incentive"]
      return settings unless incentive.is_a?(Hash) && incentive["body"].is_a?(String)

      body = sanitize_body(incentive["body"])
      settings.merge("incentive" => incentive.merge("body" => body))
    end

    def self.configuration(capture)
      settings = capture&.settings
      incentive = settings["incentive"] if settings.is_a?(Hash)
      incentive if incentive.is_a?(Hash) && incentive["enabled"] == true
    end

    def self.enabled?(capture)
      configuration(capture).present?
    end

    def self.sanitize_body(body)
      Rails::HTML5::SafeListSanitizer.new.sanitize(body, scrubber: EmailScrubber.new) if body.is_a?(String)
    end
  end
end
