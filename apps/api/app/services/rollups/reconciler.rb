# frozen_string_literal: true

module Rollups
  class Reconciler
    class << self
      def call(workspace_id:)
        expected = expected_values(workspace_id: workspace_id)
        actual = actual_values(workspace_id: workspace_id)
        keys = expected.keys | actual.keys

        differences = keys.filter_map do |key|
          expected_value = expected.fetch(key, 0)
          actual_value = actual.fetch(key, 0)
          next if expected_value == actual_value

          {
            day: key[0].iso8601,
            metric: key[1],
            dimensions: key[2],
            expected: expected_value,
            actual: actual_value
          }
        end

        { consistent: differences.empty?, differences: differences }
      end

      def expected_values(workspace_id:)
        values = Hash.new(0)
        Event.where(workspace_id: workspace_id, event_type: Incrementer::EVENT_METRICS.keys).find_each do |event|
          metric = Incrementer.metric_for(event.event_type)
          dimensions = Incrementer.dimensions_for(content_type: event.content_type, content_id: event.content_id)
          values[[event.day, metric, dimensions]] += 1
        end
        values
      end

      def actual_values(workspace_id:)
        DailyRollup
          .where(workspace_id: workspace_id, metric: Incrementer::EVENT_METRICS.values)
          .each_with_object({}) do |rollup, values|
            values[[rollup.day, rollup.metric, rollup.dimensions || {}]] = rollup.value.to_i
          end
      end
    end
  end
end
