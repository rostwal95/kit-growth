# frozen_string_literal: true

module Workspaces
  class Provisioner
    def self.call(workspace:, user:)
      Workspace.transaction do
        workspace.save!
        WorkspaceMembership.create!(workspace: workspace, user: user, role: "owner", created_at: Time.current)

        if EventStore.certified_for_experiments?
          IngestEventJob.perform_now(
            event_id: Measurement::EventId.deterministic("workspace_created", workspace.id),
            workspace_id: workspace.id,
            event_name: "workspace_created",
            occurred_at: workspace.created_at,
            source: "product_action",
            subject_type: "workspace",
            subject_id: workspace.id
          )
        end
        workspace
      end
    end

    def self.handle_conflict?(error)
      if error.is_a?(ActiveRecord::RecordInvalid)
        return error.record.is_a?(Workspace) && error.record.errors.of_kind?(:handle, :taken)
      end

      PostgresStore::UniqueConstraint.violated?(error, "index_workspaces_on_handle")
    end
  end
end
