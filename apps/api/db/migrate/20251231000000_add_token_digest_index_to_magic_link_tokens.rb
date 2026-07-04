# frozen_string_literal: true

class AddTokenDigestIndexToMagicLinkTokens < ActiveRecord::Migration[8.1]
  def change
    add_index :magic_link_tokens, :token_digest, unique: true
  end
end
