# frozen_string_literal: true

class CreateEventProjections < ActiveRecord::Migration[8.1]
  def up
    create_table :event_projections, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.uuid :event_id, null: false
      t.datetime :projected_at, null: false
    end

    add_index :event_projections, [:workspace_id, :event_id], unique: true

    execute <<~SQL.squish
      INSERT INTO event_projections (workspace_id, event_id, projected_at)
      SELECT workspace_id, id, COALESCE(occurred_at, CURRENT_TIMESTAMP)
      FROM events
      ON CONFLICT (workspace_id, event_id) DO NOTHING
    SQL
  end

  def down
    drop_table :event_projections
  end
end
