# frozen_string_literal: true

module Captures
  class Persist
    def self.call(record:, attributes:, content_type:, explicit_publish: false)
      record.class.transaction do
        record.lock! if record.persisted?
        was_published = record.published?
        record.assign_attributes(attributes)
        if attributes.key?(:settings) || attributes.key?("settings")
          record.settings = IncentiveEmail.sanitize_settings(record.settings)
        end
        transitioned = !was_published && record.published?
        published_at = Time.current if transitioned || (explicit_publish && record.published_at.nil?)
        if record.published? && (record.published_at.nil? || (transitioned && explicit_publish))
          record.published_at = published_at
        end
        next false unless record.save

        if transitioned
          Experiments::ConversionTracker.capture_published!(
            workspace: record.workspace,
            content_type: content_type,
            content_id: record.id,
            at: published_at
          )
        end

        true
      end
    end
  end
end
