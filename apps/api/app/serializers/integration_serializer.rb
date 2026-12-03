# frozen_string_literal: true

class IntegrationSerializer
  class << self
    def call(integration)
      {
        id: integration.id,
        workspace_id: integration.workspace_id,
        provider: integration.provider,
        status: integration.status,
        meta: { simulated: true, external_requests: false },
        connected_at: integration.created_at&.iso8601
      }
    end
  end
end
