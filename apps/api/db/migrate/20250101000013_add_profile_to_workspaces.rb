# frozen_string_literal: true

class AddProfileToWorkspaces < ActiveRecord::Migration[8.1]
  def change
    add_column :workspaces, :profile, :jsonb, null: false, default: {}
  end
end
