# frozen_string_literal: true

module Rollups
  class Incrementer
    EVENT_METRICS = {
      "email_open" => "broadcast_opens",
      "email_click" => "broadcast_clicks",
      "broadcast_opened" => "broadcast_opens",
      "broadcast_clicked" => "broadcast_clicks",
      "profile_view" => "profile_views",
      "profile_subscribe" => "profile_subscribers"
    }.freeze

    def self.increment_for_event!(workspace_id:, day:, event_type:, content_type:, content_id:)
      metric = metric_for(event_type)
      return unless metric

      increment!(
        workspace_id: workspace_id,
        day: day,
        metric: metric,
        dimensions: dimensions_for(content_type: content_type, content_id: content_id)
      )
    end

    def self.increment!(workspace_id:, day:, metric:, dimensions:, by: 1)
      DailyRollup.upsert_all(
        [{
          workspace_id: workspace_id,
          day: day,
          metric: metric,
          dimensions: dimensions.presence || {},
          value: by.to_i,
          created_at: Time.current
        }],
        unique_by: :index_daily_rollups_unique,
        on_duplicate: Arel.sql("value = daily_rollups.value + EXCLUDED.value")
      )
    end

    def self.metric_for(event_type)
      EVENT_METRICS[event_type.to_s]
    end

    def self.dimensions_for(content_type:, content_id:)
      {}.tap do |dimensions|
        dimensions["content_type"] = content_type if content_type.present?
        dimensions["content_id"] = content_id.to_s if content_id.present?
      end
    end
  end
end
