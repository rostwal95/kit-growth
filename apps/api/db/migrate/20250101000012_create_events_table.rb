# frozen_string_literal: true

class CreateEventsTable < ActiveRecord::Migration[8.1]
  def change
    create_table :events, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.date :day, null: false
      t.datetime :occurred_at, null: false
      t.text :event_type, null: false
      t.references :subscriber, foreign_key: true, type: :uuid
      t.text :content_type
      t.uuid :content_id
      t.jsonb :properties, null: false, default: {}
    end

    add_index :events, [:workspace_id, :day, :occurred_at], order: { occurred_at: :desc }
    add_index :events, [:workspace_id, :subscriber_id, :day, :occurred_at], order: { occurred_at: :desc }
    add_index :events, [:workspace_id, :content_type, :content_id, :day, :occurred_at], order: { occurred_at: :desc }
  end
end
