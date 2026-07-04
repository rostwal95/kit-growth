# frozen_string_literal: true

class CreateBroadcastSendTables < ActiveRecord::Migration[8.1]
  def change
    create_table :broadcast_send_batches, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.references :broadcast, null: false, foreign_key: true, type: :uuid
      t.jsonb :audience, null: false
      t.text :status, null: false, default: "queued"
      t.integer :total_recipients, null: false
      t.integer :sent_count, null: false, default: 0
      t.integer :failed_count, null: false, default: 0
      t.datetime :created_at, null: false
    end

    create_table :broadcast_recipients, id: :uuid do |t|
      t.references :send_batch, null: false, foreign_key: { to_table: :broadcast_send_batches }, type: :uuid
      t.references :subscriber, null: false, foreign_key: true, type: :uuid
      t.citext :email, null: false
      t.text :status, null: false, default: "queued"
      t.text :provider_message_id
      t.datetime :created_at, null: false
    end

    add_index :broadcast_recipients, [:send_batch_id, :status]
    add_index :broadcast_recipients, [:send_batch_id, :subscriber_id], unique: true
  end
end
