# frozen_string_literal: true

class CreateSubscribers < ActiveRecord::Migration[8.1]
  def change
    create_table :subscribers, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.citext :email, null: false
      t.text :first_name
      t.text :last_name
      t.text :status, null: false, default: "active"
      t.text :signup_source
      t.jsonb :utm
      t.jsonb :custom_fields, null: false, default: {}
      t.datetime :last_opened_at
      t.datetime :last_clicked_at
      t.datetime :discarded_at
      t.timestamps
    end

    add_index :subscribers, [:workspace_id, :email], unique: true
    add_index :subscribers, [:workspace_id, :created_at]
    add_index :subscribers, :custom_fields, using: :gin
  end
end
