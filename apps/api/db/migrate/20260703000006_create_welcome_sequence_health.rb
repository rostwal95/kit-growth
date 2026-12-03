# frozen_string_literal: true

class CreateWelcomeSequenceHealth < ActiveRecord::Migration[8.1]
  def change
    create_table :welcome_sequence_monitors, id: :uuid do |t|
      t.references :workspace, null: false, type: :uuid, index: { unique: true },
        foreign_key: { on_delete: :cascade }
      t.uuid :connection_id, null: false
      t.string :status, null: false
      t.string :form_id
      t.string :sequence_id
      t.boolean :simulation_approved, null: false, default: false
      t.timestamps
    end

    add_check_constraint :welcome_sequence_monitors, "status IN ('connected', 'paused', 'expired', 'disconnected')",
      name: "welcome_sequence_monitor_status"
    add_check_constraint :welcome_sequence_monitors, "(form_id IS NULL) = (sequence_id IS NULL)",
      name: "welcome_sequence_monitor_pair"

    create_table :welcome_sequence_deliveries, id: :uuid do |t|
      t.references :welcome_sequence_monitor, null: false, type: :uuid, index: false,
        foreign_key: { on_delete: :cascade }
      t.uuid :connection_id, null: false
      t.uuid :request_id, null: false
      t.string :kind, null: false
      t.string :status, null: false
      t.string :form_id, null: false
      t.string :sequence_id, null: false
      t.boolean :simulation_approved, null: false, default: false
      t.datetime :received_at, null: false
      t.datetime :queued_at, null: false
      t.datetime :processed_at
      t.integer :event_count, null: false, default: 0
      t.integer :duplicate_count, null: false, default: 0
      t.integer :attempt_count, null: false, default: 0
      t.integer :queue_age_ms
      t.integer :processing_ms
      t.string :error_code
    end

    add_index :welcome_sequence_deliveries, [:welcome_sequence_monitor_id, :connection_id, :received_at],
      name: "index_welcome_sequence_delivery_history"
    add_index :welcome_sequence_deliveries, [:connection_id, :kind, :request_id], unique: true,
      name: "index_welcome_sequence_delivery_request"
    add_check_constraint :welcome_sequence_deliveries, "kind IN ('baseline', 'sample_signup', 'simulation')",
      name: "welcome_sequence_delivery_kind"
    add_check_constraint :welcome_sequence_deliveries, "status IN ('queued', 'processed', 'failed')",
      name: "welcome_sequence_delivery_status"
  end
end
