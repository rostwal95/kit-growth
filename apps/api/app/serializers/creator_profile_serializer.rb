# frozen_string_literal: true

class CreatorProfileSerializer
  DEFAULT_PROFILE = {
    "displayName" => "Creator Profile",
    "bio" => "",
    "avatarUrl" => "",
    "links" => [],
    "navigation" => {
      "showProducts" => true,
      "showPosts" => true,
      "showLinks" => true,
      "showRecommendations" => true
    },
    "design" => {
      "accentColor" => "#48b5fe",
      "backgroundColor" => "#f3f4f8",
      "textColor" => "#50505A",
      "buttonTextColor" => "#FFFFFF",
      "headingFont" => "Inter",
      "headingWeight" => "Normal",
      "headingLineHeight" => 1,
      "bodyFont" => "Open Sans",
      "bodyWeight" => "Normal",
      "bodyLineHeight" => 1,
      "customCss" => ""
    },
    "posts" => {
      "enabled" => true,
      "featuredPost" => "newest",
      "visibility" => "anyone"
    },
    "products" => {
      "enabled" => true,
      "products" => []
    },
    "recommendations" => {
      "enabled" => true,
      "creators" => []
    },
    "signup" => {
      "sendConfirmationEmail" => true,
      "redirectType" => "url",
      "redirectUrl" => "",
      "autoConfirm" => false
    }
  }.freeze

  PUBLIC_DESIGN_FIELDS = %w[accentColor backgroundColor textColor buttonTextColor headingFont bodyFont].freeze

  class << self
    def call(workspace, public_view: false)
      profile = DEFAULT_PROFILE.deep_merge(workspace.profile.is_a?(Hash) ? workspace.profile : {})
      data = {
        workspace_id: workspace.id,
        handle: workspace.handle,
        name: workspace.name,
        profile: profile
      }
      if public_view
        data.delete(:workspace_id)
        data[:profile] = public_profile(profile)
      end
      data
    end

    private

    def public_profile(profile)
      data = public_strings(profile, %w[displayName display_name bio avatarUrl avatar_url])
      data["design"] = public_strings(profile["design"], PUBLIC_DESIGN_FIELDS)
      data["links"] = Array(profile["links"]).filter_map do |link|
        next unless link.is_a?(Hash) && link["isEnabled"] != false
        next unless link["url"].is_a?(String)

        public_strings(link, %w[id title url]).merge(link.slice("isEnabled").select { |_, field| field == true })
      end
      data
    end

    def public_strings(value, keys)
      return {} unless value.is_a?(Hash)

      value.slice(*keys).select { |_, field| field.is_a?(String) }
    end
  end
end
