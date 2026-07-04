# frozen_string_literal: true

class WorkspaceSerializer
  class << self
    def call(workspace, role: nil)
      {
        id: workspace.id,
        name: workspace.name,
        handle: workspace.handle,
        plan: workspace.plan,
        role: role,
        created_at: workspace.created_at&.iso8601
      }
    end
  end
end
