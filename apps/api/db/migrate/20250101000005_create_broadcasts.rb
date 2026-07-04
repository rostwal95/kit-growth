# frozen_string_literal: true

class CreateBroadcasts < ActiveRecord::Migration[8.1]
  def change
    create_table :broadcasts, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :name, null: false
      t.text :subject, null: false
      t.text :preview_text
      t.text :from_name
      t.text :from_email
      t.text :status, null: false, default: "draft"
      t.jsonb :document, null: false
      t.text :rendered_html
      t.datetime :scheduled_for
      t.datetime :sent_at
      t.datetime :created_at, null: false
    end

    add_index :broadcasts, [:workspace_id, :status]
    add_index :broadcasts, [:workspace_id, :sent_at], order: { sent_at: :desc }
  end
end
