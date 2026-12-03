# frozen_string_literal: true

module Rollups
  class Rebuilder
    def self.call(workspace_id:)
      unless EventStore.certified_for_experiments?
        raise ArgumentError, "Rollup rebuild requires the PostgreSQL event store"
      end

      Workspace.find(workspace_id).with_lock("FOR NO KEY UPDATE") do
        expected = Reconciler.expected_values(workspace_id: workspace_id)
        DailyRollup.where(workspace_id: workspace_id, metric: Incrementer::EVENT_METRICS.values).delete_all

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
        DailyRollup.insert_all!(rows) if rows.any?

        Reconciler.call(workspace_id: workspace_id)
      end
    end
  end
end
