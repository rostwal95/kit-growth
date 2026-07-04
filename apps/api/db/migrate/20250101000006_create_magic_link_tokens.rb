# frozen_string_literal: true

class CreateMagicLinkTokens < ActiveRecord::Migration[8.1]
  def change
    create_table :magic_link_tokens, id: :uuid do |t|
      t.references :user, null: false, foreign_key: true, type: :uuid
      t.text :token_digest, null: false
      t.datetime :expires_at, null: false
      t.datetime :used_at
      t.datetime :created_at, null: false
    end

    add_index :magic_link_tokens, :expires_at
  end
end
