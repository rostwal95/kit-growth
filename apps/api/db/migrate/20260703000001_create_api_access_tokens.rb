# frozen_string_literal: true

class CreateApiAccessTokens < ActiveRecord::Migration[8.1]
  def change
    create_table :api_access_tokens, id: :uuid do |t|
      t.references :user, null: false, foreign_key: true, type: :uuid
      t.text :token_digest, null: false
      t.datetime :expires_at, null: false
      t.datetime :last_used_at
      t.datetime :revoked_at
      t.datetime :created_at, null: false
    end

    add_index :api_access_tokens, :token_digest, unique: true
    add_index :api_access_tokens, [:user_id, :expires_at]
    add_index :api_access_tokens, :revoked_at
  end
end
