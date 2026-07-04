# frozen_string_literal: true

class CreateWorkspaces < ActiveRecord::Migration[8.1]
  def change
    create_table :workspaces, id: :uuid do |t|
      t.text :name, null: false
      t.text :handle
      t.text :plan, null: false, default: "free"
      t.timestamps
    end

    add_index :workspaces, :handle, unique: true
  end
end
