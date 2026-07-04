# frozen_string_literal: true

class CreateWorkspaceMemberships < ActiveRecord::Migration[8.1]
  def change
    create_table :workspace_memberships, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.references :user, null: false, foreign_key: true, type: :uuid
      t.text :role, null: false
      t.datetime :created_at, null: false
    end

    add_index :workspace_memberships, [:workspace_id, :user_id], unique: true
  end
end
