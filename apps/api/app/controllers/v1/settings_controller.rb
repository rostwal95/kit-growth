# frozen_string_literal: true

module V1
  class SettingsController < BaseController
    DEFAULT_SETTINGS = {
      "domain" => {
        "customDomain" => "",
        "verified" => false
      },
      "seo" => {
        "title" => "",
        "description" => ""
      },
      "analytics" => {
        "googleAnalyticsId" => "",
        "facebookPixelId" => ""
      }
    }.freeze

    def show
      render json: { data: merged_settings }
    end

    def update
      payload = settings_payload
      if payload.blank?
        return render_error(code: "missing_parameter", message: "settings are required", status: :bad_request)
      end

      next_settings = merged_settings.deep_merge(payload)
      profile = @workspace.profile.is_a?(Hash) ? @workspace.profile : {}
      profile["settings"] = next_settings

      if @workspace.update(profile: profile)
        render json: { data: next_settings }
      else
        render_validation_errors(@workspace)
      end
    end

    private

    def merged_settings
      stored = @workspace.profile.is_a?(Hash) ? @workspace.profile["settings"] : {}
      DEFAULT_SETTINGS.deep_merge(stored || {})
    end

    def settings_payload
      payload = params[:settings] || params[:setting] || params
      payload = payload.to_unsafe_h if payload.is_a?(ActionController::Parameters)
      return {} unless payload.is_a?(Hash)

      normalized = payload.transform_keys(&:to_s)
      normalized.slice("domain", "seo", "analytics")
    end
  end
end
