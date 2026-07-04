# frozen_string_literal: true

class CreateAutomationTables < ActiveRecord::Migration[8.1]
  def change
    create_table :sequences, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :name, null: false
      t.text :status, null: false, default: "draft"
      t.datetime :created_at, null: false
    end

    create_table :sequence_steps, id: :uuid do |t|
      t.references :sequence, null: false, foreign_key: true, type: :uuid
      t.integer :position, null: false
      t.integer :delay_days, null: false, default: 0
      t.text :subject, null: false
      t.jsonb :document, null: false
      t.datetime :created_at, null: false
    end

    add_index :sequence_steps, [:sequence_id, :position], unique: true

    create_table :automations, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :name, null: false
      t.text :status, null: false, default: "draft"
      t.jsonb :definition, null: false
      t.datetime :created_at, null: false
    end

    create_table :automation_runs, id: :uuid do |t|
      t.references :automation, null: false, foreign_key: true, type: :uuid
      t.references :subscriber, null: false, foreign_key: true, type: :uuid
      t.jsonb :state, null: false
      t.text :status, null: false, default: "running"
      t.timestamps
    end
  end
end
