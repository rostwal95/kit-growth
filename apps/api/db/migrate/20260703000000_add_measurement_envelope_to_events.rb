# frozen_string_literal: true

class AddMeasurementEnvelopeToEvents < ActiveRecord::Migration[8.1]
  def change
    add_column :events, :schema_version, :integer, null: false, default: 1
    add_column :events, :source, :text, null: false, default: "api"
    add_column :events, :actor_type, :text
    add_column :events, :actor_id, :uuid
    add_column :events, :subject_type, :text
    add_column :events, :subject_id, :uuid
    add_column :events, :experiment_id, :uuid
    add_column :events, :variant_id, :uuid

    add_index :events, [:workspace_id, :event_type, :occurred_at]
    add_index :events, [:workspace_id, :experiment_id, :variant_id],
      name: "index_events_on_workspace_experiment_variant"

    add_check_constraint :events, "schema_version > 0", name: "events_schema_version_positive"
  end
end
