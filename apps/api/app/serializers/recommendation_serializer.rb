# frozen_string_literal: true

class RecommendationSerializer
  class << self
    def call(recommendation, metrics: {})
      {
        id: recommendation.id,
        workspace_id: recommendation.workspace_id,
        name: recommendation.recommended_creator_name,
        url: recommendation.recommended_creator_url,
        status: recommendation.status,
        created_at: recommendation.created_at&.iso8601,
        metrics: metrics || {}
      }
    end
  end
end
