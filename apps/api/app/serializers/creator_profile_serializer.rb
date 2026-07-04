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

  class << self
    def call(workspace)
      {
        workspace_id: workspace.id,
        handle: workspace.handle,
        name: workspace.name,
        profile: DEFAULT_PROFILE.deep_merge(workspace.profile || {})
      }
    end
  end
end
