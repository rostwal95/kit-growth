# frozen_string_literal: true

module Recommendations
  class MetricsReport
    METRICS = %w[recommendation_views recommendation_subscribers].freeze

    def self.call(workspace:, start_date:, end_date:)
      new(workspace: workspace, start_date: start_date, end_date: end_date).call
    end

    def initialize(workspace:, start_date:, end_date:)
      @workspace = workspace
      @start_date = start_date
      @end_date = end_date
    end

    def call
      by_id = Hash.new { |hash, key| hash[key] = { views: 0, subscribers: 0 } }

      DailyRollup
        .where(workspace: @workspace, metric: METRICS, day: @start_date..@end_date)
        .where("dimensions @> ?", { "content_type" => "recommendation" }.to_json)
        .select(
          "metric",
          "dimensions ->> 'content_id' AS content_id",
          "SUM(value) AS total"
        )
        .group("metric", "content_id")
        .each do |row|
          next if row.content_id.blank?

          metrics = by_id[row.content_id]
          if row.metric == "recommendation_views"
            metrics[:views] += row.total.to_i
          else
            metrics[:subscribers] += row.total.to_i
          end
        end

      totals = {
        views: by_id.values.sum { |item| item[:views].to_i },
        subscribers: by_id.values.sum { |item| item[:subscribers].to_i }
      }

      totals[:conversion_rate] = if totals[:views].positive?
        ((totals[:subscribers].to_f / totals[:views]) * 100).round(2)
      else
        0.0
      end

      totals[:recommending_me] = DailyRollup
        .where(workspace: @workspace, metric: "recommendation_recommending_me", day: @start_date..@end_date)
        .sum(:value)
        .to_i

      { by_id: by_id, totals: totals }
    end
  end
end
