# frozen_string_literal: true

class LandingPageSerializer
  class << self
    def call(landing_page, include_document: false, include_thank_you: false, public_view: false)
      data = {
        id: landing_page.id,
        workspace_id: landing_page.workspace_id,
        name: landing_page.name,
        status: landing_page.status,
        slug: landing_page.slug,
        settings: public_view ? Captures::PublicSettings.call(landing_page.settings) : Captures::IncentiveEmail.sanitize_settings(landing_page.settings),
        public_url: landing_page.public_url,
        published_at: format_time(landing_page.published_at),
        created_at: format_time(landing_page.created_at),
        updated_at: format_time(landing_page.updated_at)
      }

      data[:document] = landing_page.document if include_document
      data[:thank_you_document] = landing_page.thank_you_document if include_thank_you
      data.delete(:workspace_id) if public_view
      data
    end

    private

    def format_time(value)
      value&.iso8601
    end
  end
end
