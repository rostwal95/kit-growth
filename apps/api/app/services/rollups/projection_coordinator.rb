# frozen_string_literal: true

module Rollups
  class ProjectionCoordinator
    def self.project_once!(envelope)
      projected = false

      DailyRollup.transaction do
        insert = EventProjection.insert_all(
          [{
            workspace_id: envelope.workspace_id,
            event_id: envelope.event_id,
            projected_at: Time.current
          }],
          unique_by: :index_event_projections_on_workspace_id_and_event_id,
          returning: %w[id]
        )
        next if insert.rows.empty?

        Incrementer.increment_for_event!(
          workspace_id: envelope.workspace_id,
          day: envelope.day,
          event_type: envelope.event_name,
          content_type: envelope.content_type,
          content_id: envelope.content_id
        )
        projected = true
      end

      projected
    end
  end
end
