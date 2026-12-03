# frozen_string_literal: true

class ScopeFixtureIntegrationWorkflows < ActiveRecord::Migration[8.1]
  def up
    add_column :welcome_sequence_monitors, :workflow_key, :string, null: false, default: "welcome-sequence-health"
    add_index :welcome_sequence_monitors, [:workspace_id, :workflow_key], unique: true,
      name: "index_fixture_monitors_on_workspace_and_workflow"
    remove_index :welcome_sequence_monitors, :workspace_id
    add_check_constraint :welcome_sequence_monitors, "workflow_key IN ('welcome-sequence-health', 'purchase-to-tag-health')",
      name: "fixture_monitor_workflow_key"
  end

  def down
    raise ActiveRecord::IrreversibleMigration, "A workspace can contain independent monitors and histories"
  end
end
