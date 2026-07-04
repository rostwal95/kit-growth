# frozen_string_literal: true

class CreateUsers < ActiveRecord::Migration[8.1]
  def change
    create_table :users, id: :uuid do |t|
      t.citext :email, null: false
      t.text :name
      t.timestamps
    end

    add_index :users, :email, unique: true
  end
end
