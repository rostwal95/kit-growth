# frozen_string_literal: true

module Captures
  module TagSelection
    def self.published_ids(capture)
      fields = %w[editor content form fields].reduce(capture.settings) do |section, key|
        section[key] if section.is_a?(Hash)
      end
      Array(fields).flat_map do |field|
        field.is_a?(Hash) && field["type"] == "tags" ? Array(field["tagIds"]) : []
      end
    end

    def self.apply!(submission, subscriber, capture)
      eligible_ids = submission.selected_tag_ids & published_ids(capture)
      return if eligible_ids.empty?

      rows = subscriber.workspace.tags.active.where(id: eligible_ids).pluck(:id).map do |tag_id|
        { subscriber_id: subscriber.id, tag_id: tag_id, created_at: Time.current }
      end
      SubscriberTag.insert_all(rows, unique_by: %i[subscriber_id tag_id]) if rows.any?
    end
  end
end
