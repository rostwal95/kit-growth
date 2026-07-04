# frozen_string_literal: true

module Rollups
  class Rebuilder
    def self.call(workspace_id:)
      expected = Reconciler.expected_values(workspace_id: workspace_id)

      DailyRollup.transaction do
        DailyRollup.where(workspace_id: workspace_id, metric: Incrementer::EVENT_METRICS.values).delete_all
        next if expected.empty?

        now = Time.current
        rows = expected.map do |(day, metric, dimensions), value|
          {
            workspace_id: workspace_id,
            day: day,
            metric: metric,
            dimensions: dimensions,
            value: value,
            created_at: now
          }
        end
        DailyRollup.insert_all!(rows)
      end

      Reconciler.call(workspace_id: workspace_id)
    end
  end
end
