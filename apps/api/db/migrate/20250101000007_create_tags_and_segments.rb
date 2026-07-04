# frozen_string_literal: true

class CreateTagsAndSegments < ActiveRecord::Migration[8.1]
  def change
    create_table :tags, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :name, null: false
      t.text :color
      t.datetime :created_at, null: false
      t.datetime :discarded_at
    end

    add_index :tags, [:workspace_id, :name], unique: true

    create_table :subscriber_tags, primary_key: [:subscriber_id, :tag_id] do |t|
      t.references :subscriber, null: false, foreign_key: true, type: :uuid
      t.references :tag, null: false, foreign_key: true, type: :uuid
      t.datetime :created_at, null: false
    end

    create_table :segments, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :name, null: false
      t.jsonb :rules, null: false
      t.integer :estimated_count
      t.timestamps
    end
  end
end
