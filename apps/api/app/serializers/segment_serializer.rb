# frozen_string_literal: true

class SegmentSerializer
  class << self
    def call(segment, include_rules: false)
      data = {
        id: segment.id,
        workspace_id: segment.workspace_id,
        name: segment.name,
        estimated_count: segment.estimated_count,
        created_at: segment.created_at&.iso8601,
        updated_at: segment.updated_at&.iso8601
      }

      data[:rules] = segment.rules if include_rules
      data
    end
  end
end
