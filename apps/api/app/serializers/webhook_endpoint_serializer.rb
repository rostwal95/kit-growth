# frozen_string_literal: true

class WebhookEndpointSerializer
  class << self
    def call(endpoint)
      {
        id: endpoint.id,
        workspace_id: endpoint.workspace_id,
        url: endpoint.url,
        events: endpoint.events,
        status: endpoint.status,
        secret_preview: endpoint.secret.to_s[0, 6],
        created_at: endpoint.created_at&.iso8601
      }
    end
  end
end
