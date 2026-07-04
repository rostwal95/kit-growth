# frozen_string_literal: true

class TagSerializer
  class << self
    def call(tag)
      {
        id: tag.id,
        workspace_id: tag.workspace_id,
        name: tag.name,
        color: tag.color,
        subscriber_count: tag.respond_to?(:subscribers_count) ? tag.subscribers_count.to_i : tag.subscribers.count,
        created_at: tag.created_at&.iso8601
      }
    end
  end
end
